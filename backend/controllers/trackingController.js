
const pool = require("../config/db");

const allowedStatuses = ["Pending", "In Transit", "Delivered"];

exports.trackShipment = async (req, res) => {
  try {
    const awb = String(req.params.awb || "").trim();

    const result = await pool.query(
      `SELECT awb, status, sender_city, receiver_city,
              receiver_name, booking_date, created_at,
              courier_partner
       FROM bookings WHERE awb = $1`,
      [awb]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: "Shipment not found"
      });
    }

    const row = result.rows[0];

    res.json({
      success: true,
      shipment: {
        awb: row.awb,
        status: row.status,
        origin: row.sender_city,
        destination: row.receiver_city,
        receiverName: row.receiver_name,
        bookingDate: row.booking_date,
        createdAt: row.created_at,
        courierPartner: row.courier_partner
      }
    });
  } catch (error) {
    console.error("TRACK ERROR:", error);
    res.status(500).json({
      success: false,
      message: "Unable to track shipment"
    });
  }
};

exports.getTrackingEvents = async (req, res) => {
  try {
    const booking = await pool.query(
      "SELECT id FROM bookings WHERE awb = $1",
      [req.params.awb]
    );

    if (!booking.rows.length) {
      return res.status(404).json({
        success: false,
        message: "Shipment not found"
      });
    }

    const result = await pool.query(
      `SELECT id, status, title, location, description,
              created_at AS "createdAt"
       FROM tracking_events
       WHERE booking_id = $1
       ORDER BY created_at ASC, id ASC`,
      [booking.rows[0].id]
    );

    res.json({
      success: true,
      events: result.rows
    });
  } catch (error) {
    console.error("TRACKING EVENTS ERROR:", error);
    res.status(500).json({
      success: false,
      message: "Unable to load tracking events"
    });
  }
};

exports.addTrackingEvent = async (req, res) => {
  const client = await pool.connect();

  try {
    const { status, title, location, description } = req.body;

    if (
      !allowedStatuses.includes(status) ||
      typeof title !== "string" ||
      !title.trim() ||
      title.trim().length > 200 ||
      (location != null &&
        (typeof location !== "string" || location.length > 200)) ||
      (description != null &&
        (typeof description !== "string" || description.length > 5000))
    ) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid status and event title"
      });
    }

    await client.query("BEGIN");

    const booking = await client.query(
      "SELECT id FROM bookings WHERE awb = $1 FOR UPDATE",
      [req.params.awb]
    );

    if (!booking.rows.length) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        success: false,
        message: "Shipment not found"
      });
    }

    const bookingId = booking.rows[0].id;

    const result = await client.query(
      `INSERT INTO tracking_events
         (booking_id, status, title, location, description)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, status, title, location, description,
                 created_at AS "createdAt"`,
      [
        bookingId,
        status,
        title.trim(),
        location?.trim() || null,
        description?.trim() || null
      ]
    );

    await client.query(
      "UPDATE bookings SET status = $1 WHERE id = $2",
      [status, bookingId]
    );

    await client.query("COMMIT");

    res.status(201).json({
      success: true,
      message: "Tracking event saved successfully",
      event: result.rows[0]
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("ADD TRACKING EVENT ERROR:", error);

    res.status(500).json({
      success: false,
      message: "Unable to save tracking event"
    });
  } finally {
    client.release();
  }
};

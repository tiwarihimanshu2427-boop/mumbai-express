
const pool = require("../config/db");
const { randomUUID } = require("crypto");

const fields = [
  "booking_date", "branch", "booking_type", "customer_type",
  "sender_name", "sender_phone", "sender_address",
  "sender_city", "sender_state", "sender_pincode",
  "receiver_name", "receiver_phone", "receiver_address",
  "receiver_city", "receiver_state", "receiver_pincode",
  "package_type", "weight", "pieces", "length", "width",
  "height", "declared_value", "service_type", "payment_mode",
  "shipping_charge", "cod_amount", "remarks"
];

const camel = (name) =>
  name.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());

const numericFields = new Set([
  "weight", "pieces", "length", "width", "height",
  "declared_value", "shipping_charge", "cod_amount"
]);

function toFrontend(row) {
  const booking = {
    id: row.id,
    bookingId: row.awb,
    awb: row.awb,
    status: row.status,
    createdAt: row.created_at,
    courierPartner: row.courier_partner
  };

  for (const field of fields) {
    booking[camel(field)] = row[field];
  }

  return booking;
}

exports.createBooking = async (req, res) => {
  try {
    const data = req.body;

    if (
      !String(data.senderName || "").trim() ||
      !String(data.receiverName || "").trim() ||
      !String(data.receiverAddress || "").trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Sender, receiver and delivery address are required"
      });
    }

    const weight = Number(data.weight);
    const charge = Number(data.shippingCharge);

    if (
      !Number.isFinite(weight) || weight <= 0 ||
      data.shippingCharge === "" ||
      !Number.isFinite(charge) || charge < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid weight or shipping charge"
      });
    }

    const awb = `ME${randomUUID().replace(/-/g, "").slice(0, 20).toUpperCase()}`;

    const values = fields.map((field) => {
      const value = data[camel(field)];

      if (value === undefined || value === null || value === "") {
        return null;
      }

      if (numericFields.has(field)) {
        const number = Number(value);
        return Number.isFinite(number) ? number : null;
      }

      return value;
    });

    const columns = [
      "awb", "customer_name", "customer_phone",
      "pickup_address", "delivery_address",
      "destination_city", "destination_pincode",
      "weight", "amount", "status",
      ...fields.filter((field) => field !== "weight")
    ];

    const params = [
      awb,
      data.senderName,
      data.senderPhone || null,
      data.senderAddress || null,
      data.receiverAddress,
      data.receiverCity || null,
      data.receiverPincode || null,
      weight,
      charge,
      "Pending",
      ...fields
        .filter((field) => field !== "weight")
        .map((field) => values[fields.indexOf(field)])
    ];

    const placeholders = columns.map((_, i) => `$${i + 1}`);

    const result = await pool.query(
      `INSERT INTO bookings (${columns.join(", ")})
       VALUES (${placeholders.join(", ")})
       RETURNING *`,
      params
    );

    return res.status(201).json({
      success: true,
      message: "Booking created successfully",
      booking: toFrontend(result.rows[0])
    });
  } catch (error) {
    console.error("CREATE BOOKING ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create booking"
    });
  }
};

exports.getBookings = async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM bookings ORDER BY created_at DESC"
    );

    return res.json({
      success: true,
      bookings: result.rows.map(toFrontend)
    });
  } catch (error) {
    console.error("GET BOOKINGS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch bookings"
    });
  }
};

exports.getBookingByAwb = async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM bookings WHERE awb = $1",
      [req.params.awb]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: "Booking not found"
      });
    }

    return res.json({
      success: true,
      booking: toFrontend(result.rows[0])
    });
  } catch (error) {
    console.error("GET BOOKING ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch booking"
    });
  }
};


exports.updateBookingStatus = async (req, res) => {
  const allowed = ["Pending", "In Transit", "Delivered"];
  const { status, remarks } = req.body || {};

  if (!allowed.includes(status)) {
    return res.status(400).json({
      success: false,
      message: "Invalid booking status"
    });
  }

  if (
    remarks !== undefined &&
    (typeof remarks !== "string" || remarks.length > 1000)
  ) {
    return res.status(400).json({
      success: false,
      message: "Remarks must be 1000 characters or fewer"
    });
  }

  const client = await pool.connect().catch((error) => {
    console.error("DATABASE CONNECTION ERROR:", error);
    return null;
  });

  if (!client) {
    return res.status(500).json({
      success: false,
      message: "Database unavailable"
    });
  }

  try {
    await client.query("BEGIN");

    const existing = await client.query(
      "SELECT id, status FROM bookings WHERE id = $1 FOR UPDATE",
      [req.params.id]
    );

    if (!existing.rows.length) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        success: false,
        message: "Booking not found"
      });
    }

    const previousStatus = existing.rows[0].status;

    if (previousStatus === status) {
      await client.query("COMMIT");

      return res.json({
        success: true,
        message: "Booking already has this status",
        unchanged: true
      });
    }

    const updated = await client.query(
      `UPDATE bookings
       SET status = $1
       WHERE id = $2
       RETURNING *`,
      [status, req.params.id]
    );

    await client.query(
      `INSERT INTO booking_tracking_events
        (booking_id, status, remarks)
       VALUES ($1, $2, $3)`,
      [
        req.params.id,
        status,
        remarks?.trim() || null
      ]
    );

    await client.query("COMMIT");

    return res.json({
      success: true,
      message: "Booking status updated successfully",
      booking: toFrontend(updated.rows[0])
    });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});

    console.error("UPDATE BOOKING ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update booking status"
    });
  } finally {
    client.release();
  }
};

exports.getBookingTracking = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         e.id,
         e.status,
         e.remarks,
         e.created_at
       FROM booking_tracking_events e
       INNER JOIN bookings b ON b.id = e.booking_id
       WHERE b.awb = $1
       ORDER BY e.created_at ASC, e.id ASC`,
      [req.params.awb]
    );

    return res.json({
      success: true,
      events: result.rows
    });
  } catch (error) {
    console.error("GET TRACKING ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch tracking history"
    });
  }
};


exports.deleteBooking = async (req, res) => {
  try {
    const result = await pool.query(
      "DELETE FROM bookings WHERE id = $1 RETURNING id",
      [req.params.id]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: "Booking not found"
      });
    }

    return res.json({
      success: true,
      message: "Booking deleted successfully"
    });
  } catch (error) {
    console.error("DELETE BOOKING ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete booking"
    });
  }
};

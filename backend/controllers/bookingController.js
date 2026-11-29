
const pool = require("../config/db");
const { randomUUID } = require("crypto");

const fields = [
  "booking_date",
  "branch",
  "booking_type",
  "customer_type",
  "sender_name",
  "sender_phone",
  "sender_address",
  "sender_city",
  "sender_state",
  "sender_pincode",
  "receiver_name",
  "receiver_phone",
  "receiver_address",
  "receiver_city",
  "receiver_state",
  "receiver_pincode",
  "package_type",
  "weight",
  "pieces",
  "length",
  "width",
  "height",
  "declared_value",
  "service_type",
  "payment_mode",
  "shipping_charge",
  "cod_amount",
  "remarks",
  "courier_partner"
];

const numericFields = new Set([
  "weight",
  "pieces",
  "length",
  "width",
  "height",
  "declared_value",
  "shipping_charge",
  "cod_amount"
]);

const camel = (name) =>
  name.replace(/_([a-z])/g, (_, c) => c.toUpperCase());

function toFrontend(row) {
  const booking = {
    id: row.id,
    bookingId: row.awb,
    awb: row.awb,
    status: row.status,
    createdAt: row.created_at,
    courierPartner: row.courier_partner,
    clientId: row.client_id ?? null,
    companyName: row.company_name ?? null,
    contactName: row.contact_name ?? null,
    bookingSource: row.client_id != null ? "Client Portal" : "Unknown",
    clientId: row.client_id ?? null,
    companyName: row.company_name ?? null,
    contactName: row.contact_name ?? null,
    bookingSource: row.client_id != null ? "Client Portal" : "Unknown",};

  for (const field of fields) {
    booking[camel(field)] = row[field];
  }

  return booking;
}

function validate(data, partial = false) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return "Invalid booking data";
  }

  if (!partial) {
    if (
      !String(data.senderName || "").trim() ||
      !String(data.receiverName || "").trim() ||
      !String(data.receiverAddress || "").trim()
    ) {
      return "Sender, receiver and delivery address are required";
    }
  }

  if (
    data.weight !== undefined &&
    data.weight !== null &&
    data.weight !== ""
  ) {
    if (!Number.isFinite(Number(data.weight)) ||
        Number(data.weight) <= 0) {
      return "Weight must be greater than zero";
    }
  } else if (!partial) {
    return "Weight is required";
  }

  if (
    data.shippingCharge !== undefined &&
    data.shippingCharge !== null &&
    data.shippingCharge !== ""
  ) {
    if (!Number.isFinite(Number(data.shippingCharge)) ||
        Number(data.shippingCharge) < 0) {
      return "Shipping charge must be zero or greater";
    }
  } else if (!partial) {
    return "Shipping charge is required";
  }

  for (const field of numericFields) {
    const key = camel(field);
    const value = data[key];

    if (value === undefined || value === null || value === "") {
      continue;
    }

    if (!Number.isFinite(Number(value))) {
      return `Invalid ${key}`;
    }

    if (field === "pieces" &&
        (!Number.isInteger(Number(value)) || Number(value) < 1)) {
      return "Pieces must be a positive whole number";
    }

    if (field !== "weight" && Number(value) < 0) {
      return `${key} cannot be negative`;
    }
  }

  if (
    data.bookingDate &&
    !/^\d{4}-\d{2}-\d{2}$/.test(String(data.bookingDate))
  ) {
    return "Invalid booking date";
  }

  return null;
}

function normalizeValue(field, value) {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  if (numericFields.has(field)) {
    return Number(value);
  }

  if (field === "booking_date") {
    return String(value).slice(0, 10);
  }

  return String(value).trim();
}

function buildBookingInsert(data) {
  const awb =
    "ME" +
    randomUUID().replace(/-/g, "").slice(0, 20).toUpperCase();

  const columns = [
    "awb",
    "customer_name",
    "customer_phone",
    "pickup_address",
    "delivery_address",
    "destination_city",
    "destination_pincode",
    "amount",
    "status",
    ...fields
  ];

  const values = [
    awb,
    String(data.senderName).trim(),
    data.senderPhone || null,
    data.senderAddress || null,
    String(data.receiverAddress).trim(),
    data.receiverCity || null,
    data.receiverPincode || null,
    Number(data.shippingCharge),
    "Pending",
    ...fields.map((field) =>
      normalizeValue(field, data[camel(field)])
    )
  ];

  const placeholders = values.map((_, i) => `$${i + 1}`);

  return {
    sql: `
      INSERT INTO bookings (${columns.join(", ")})
      VALUES (${placeholders.join(", ")})
      RETURNING *
    `,
    values
  };
}

exports.createBooking = async (req, res) => {
  try {
    const error = validate(req.body);

    if (error) {
      return res.status(400).json({
        success: false,
        message: error
      });
    }

    const query = buildBookingInsert(req.body);
    const result = await pool.query(query.sql, query.values);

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
      "SELECT b.*, c.company_name, c.contact_name FROM bookings b LEFT JOIN client_accounts c ON c.id = b.client_id ORDER BY b.created_at DESC, b.id DESC"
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
      "SELECT b.*, c.company_name, c.contact_name FROM bookings b LEFT JOIN client_accounts c ON c.id = b.client_id WHERE b.awb = $1",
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

exports.updateBooking = async (req, res) => {
  try {
    const data = req.body || {};
    const error = validate(data, true);

    if (error) {
      return res.status(400).json({
        success: false,
        message: error
      });
    }

    const updates = [];
    const values = [];

    for (const field of fields) {
      const key = camel(field);

      if (!Object.prototype.hasOwnProperty.call(data, key)) {
        continue;
      }

      if (
        ["sender_name", "receiver_name", "receiver_address"].includes(field) &&
        !String(data[key] || "").trim()
      ) {
        return res.status(400).json({
          success: false,
          message: `${key} is required`
        });
      }

      if (
        ["weight", "shipping_charge"].includes(field) &&
        (data[key] === "" || data[key] === null)
      ) {
        return res.status(400).json({
          success: false,
          message: `${key} cannot be empty`
        });
      }

      values.push(normalizeValue(field, data[key]));
      updates.push(`${field} = $${values.length}`);
    }

    if (!updates.length) {
      return res.status(400).json({
        success: false,
        message: "No booking fields supplied"
      });
    }

    // Keep legacy columns synchronized.
    const legacy = [
      ["senderName", "customer_name"],
      ["senderPhone", "customer_phone"],
      ["senderAddress", "pickup_address"],
      ["receiverAddress", "delivery_address"],
      ["receiverCity", "destination_city"],
      ["receiverPincode", "destination_pincode"],
      ["shippingCharge", "amount"]
    ];

    for (const [key, column] of legacy) {
      if (Object.prototype.hasOwnProperty.call(data, key)) {
        values.push(
          key === "shippingCharge"
            ? Number(data[key])
            : data[key] || null
        );

        updates.push(`${column} = $${values.length}`);
      }
    }

    values.push(req.params.id);

    const result = await pool.query(
      `UPDATE bookings
       SET ${updates.join(", ")}
       WHERE id = $${values.length}
       RETURNING *`,
      values
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: "Booking not found"
      });
    }

    return res.json({
      success: true,
      message: "Booking updated successfully",
      booking: toFrontend(result.rows[0])
    });
  } catch (error) {
    console.error("EDIT BOOKING ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update booking"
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

  let client;

  try {
    client = await pool.connect();
    await client.query("BEGIN");

    const existing = await client.query(
      "SELECT * FROM bookings WHERE id = $1 FOR UPDATE",
      [req.params.id]
    );

    if (!existing.rows.length) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        success: false,
        message: "Booking not found"
      });
    }

    if (existing.rows[0].status === status) {
      await client.query("COMMIT");

      return res.json({
        success: true,
        unchanged: true,
        message: "Booking already has this status",
        booking: toFrontend(existing.rows[0])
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
      `INSERT INTO tracking_events
        (booking_id, status, title, description)
       VALUES ($1, $2, $3, $4)`,
      [
        req.params.id,
        status,
        `Shipment ${status}`,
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
    if (client) {
      await client.query("ROLLBACK").catch(() => {});
    }

    console.error("UPDATE BOOKING STATUS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update booking status"
    });
  } finally {
    if (client) client.release();
  }
};

exports.getBookingTracking = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         e.id,
         e.status,
         e.title,
         e.location,
         e.description,
         e.description AS remarks,
         e.created_at
       FROM tracking_events e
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

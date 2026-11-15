
const pool = require("../config/db");

const columns = `
  id,
  quotation_no AS "quotationNo",
  quotation_date AS "date",
  valid_until AS "validUntil",
  customer_name AS "customerName",
  customer_phone AS "customerPhone",
  customer_email AS "customerEmail",
  origin,
  destination,
  service_type AS "serviceType",
  package_type AS "packageType",
  weight,
  pieces,
  rate,
  packing_charge AS "packingCharge",
  other_charge AS "otherCharge",
  discount,
  tax_rate AS "taxRate",
  remarks,
  status,
  created_at AS "createdAt"
`;

const fields = [
  "quotation_date",
  "valid_until",
  "customer_name",
  "customer_phone",
  "customer_email",
  "origin",
  "destination",
  "service_type",
  "package_type",
  "weight",
  "pieces",
  "rate",
  "packing_charge",
  "other_charge",
  "discount",
  "tax_rate",
  "remarks",
  "status"
];

function normalize(body = {}) {
  return [
    body.date,
    body.validUntil || null,
    String(body.customerName || "").trim(),
    String(body.customerPhone || "").trim(),
    body.customerEmail || null,
    String(body.origin || "").trim(),
    String(body.destination || "").trim(),
    body.serviceType || "Surface",
    body.packageType || "Parcel",
    Number(body.weight),
    Number(body.pieces),
    Number(body.rate),
    Number(body.packingCharge || 0),
    Number(body.otherCharge || 0),
    Number(body.discount || 0),
    Number(body.taxRate || 0),
    body.remarks || "",
    body.status || "Draft"
  ];
}

const allowedStatuses = [
  "Draft",
  "Sent",
  "Accepted",
  "Rejected"
];

function validate(values) {
  const [
    date, validUntil, customerName, customerPhone,
    , origin, destination, , , weight, pieces,
    rate, packing, other, discount, taxRate,
    , status
  ] = values;

  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return "Valid quotation date is required";
  }

  if (validUntil && validUntil < date) {
    return "Validity date cannot be before quotation date";
  }

  if (!customerName || !/^\d{10}$/.test(customerPhone)) {
    return "Valid customer name and 10-digit phone are required";
  }

  if (!origin || !destination) {
    return "Origin and destination are required";
  }

  if (
    !Number.isFinite(weight) || weight <= 0 ||
    !Number.isInteger(pieces) || pieces < 1 ||
    [rate, packing, other, discount, taxRate].some(
      n => !Number.isFinite(n) || n < 0
    ) ||
    taxRate > 100
  ) {
    return "Invalid shipment or charge details";
  }

  if (!allowedStatuses.includes(status)) {
    return "Invalid quotation status";
  }

  return null;
}

exports.getQuotations = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT ${columns}
       FROM quotations
       ORDER BY id DESC`
    );

    return res.json({
      success: true,
      quotations: result.rows
    });
  } catch (error) {
    console.error("GET QUOTATIONS:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to load quotations"
    });
  }
};

exports.createQuotation = async (req, res) => {
  try {
    const values = normalize(req.body);
    const error = validate(values);

    if (error) {
      return res.status(400).json({
        success: false,
        message: error
      });
    }

    const quotationNo =
      `MEQ-${Date.now()}-${require("crypto")
        .randomBytes(3).toString("hex").toUpperCase()}`;

    const insertFields = ["quotation_no", ...fields];
    const placeholders = insertFields.map(
      (_, i) => `$${i + 1}`
    ).join(", ");

    const result = await pool.query(
      `INSERT INTO quotations
       (${insertFields.join(", ")})
       VALUES (${placeholders})
       RETURNING ${columns}`,
      [quotationNo, ...values]
    );

    return res.status(201).json({
      success: true,
      message: "Quotation created successfully",
      quotation: result.rows[0]
    });
  } catch (error) {
    console.error("CREATE QUOTATION:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to create quotation"
    });
  }
};

exports.updateQuotation = async (req, res) => {
  try {
    const id = req.params.id;

    const existing = await pool.query(
      `SELECT ${columns} FROM quotations WHERE id = $1`,
      [id]
    );

    if (!existing.rows.length) {
      return res.status(404).json({
        success: false,
        message: "Quotation not found"
      });
    }

    const current = existing.rows[0];
    const merged = { ...current, ...req.body };

    // PostgreSQL dates are returned as ISO-compatible values.
    for (const key of ["date", "validUntil"]) {
      if (merged[key] instanceof Date) {
        merged[key] = merged[key].toISOString().slice(0, 10);
      } else if (typeof merged[key] === "string") {
        merged[key] = merged[key].slice(0, 10);
      }
    }

    const values = normalize(merged);
    const error = validate(values);

    if (error) {
      return res.status(400).json({
        success: false,
        message: error
      });
    }

    const assignments = fields.map(
      (field, i) => `${field} = $${i + 1}`
    ).join(", ");

    const result = await pool.query(
      `UPDATE quotations
       SET ${assignments}, updated_at = NOW()
       WHERE id = $${fields.length + 1}
       RETURNING ${columns}`,
      [...values, id]
    );

    return res.json({
      success: true,
      message: "Quotation updated successfully",
      quotation: result.rows[0]
    });
  } catch (error) {
    console.error("UPDATE QUOTATION:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to update quotation"
    });
  }
};

exports.deleteQuotation = async (req, res) => {
  try {
    const result = await pool.query(
      "DELETE FROM quotations WHERE id = $1 RETURNING id",
      [req.params.id]
    );

    if (!result.rowCount) {
      return res.status(404).json({
        success: false,
        message: "Quotation not found"
      });
    }

    return res.json({
      success: true,
      message: "Quotation deleted successfully"
    });
  } catch (error) {
    console.error("DELETE QUOTATION:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to delete quotation"
    });
  }
};


const express = require("express");
const jwt = require("jsonwebtoken");
const pool = require("../config/db");

const router = express.Router();

// CLIENT AUTHENTICATION
async function requireClient(req, res, next) {
  const authorization = req.headers.authorization || "";
  const [scheme, token] = authorization.split(" ");

  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({
      success: false,
      message: "Client login required"
    });
  }

  let payload;

  try {
    payload = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ["HS256"],
      issuer: "mumbai-express",
      audience: "client-portal"
    });
  } catch {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired client session"
    });
  }

  if (payload.role !== "client") {
    return res.status(403).json({
      success: false,
      message: "Client access only"
    });
  }

  try {
    const result = await pool.query(
      `SELECT id, status
       FROM client_accounts
       WHERE id = $1`,
      [payload.sub]
    );

    const client = result.rows[0];

    if (!client || client.status !== "active") {
      return res.status(403).json({
        success: false,
        message: "Client account is not active"
      });
    }

    req.client = client;
    return next();
  } catch (error) {
    console.error("CLIENT AUTH DB ERROR:", error);

    return res.status(503).json({
      success: false,
      message: "Unable to verify client account"
    });
  }
}

router.use(requireClient);

// GET CLIENT INVOICES
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
        id,
        invoice_number,
        awb,
        customer_name,
        description,
        subtotal,
        tax_amount,
        total_amount,
        status,
        invoice_date,
        due_date,
        created_at
       FROM client_invoices
       WHERE client_id = $1
       ORDER BY invoice_date DESC, id DESC`,
      [req.client.id]
    );

    return res.json({
      success: true,
      invoices: result.rows
    });
  } catch (error) {
    console.error("CLIENT INVOICES ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load invoices"
    });
  }
});

// GET SINGLE INVOICE
router.get("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id < 1) {
      return res.status(400).json({
        success: false,
        message: "Invalid invoice ID"
      });
    }

    const result = await pool.query(
      `SELECT
        id,
        invoice_number,
        awb,
        customer_name,
        description,
        subtotal,
        tax_amount,
        total_amount,
        status,
        invoice_date,
        due_date,
        created_at
       FROM client_invoices
       WHERE id = $1
         AND client_id = $2`,
      [id, req.client.id]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: "Invoice not found"
      });
    }

    return res.json({
      success: true,
      invoice: result.rows[0]
    });
  } catch (error) {
    console.error("CLIENT INVOICE DETAILS:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load invoice details"
    });
  }
});

module.exports = router;

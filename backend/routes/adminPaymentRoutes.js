
const express = require("express");
const pool = require("../config/db");

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         p.*,
         c.company_name,
         c.email AS client_email,
         i.invoice_number
       FROM client_payments p
       JOIN client_accounts c ON c.id = p.client_id
       LEFT JOIN client_invoices i ON i.id = p.invoice_id
       ORDER BY p.created_at DESC, p.id DESC`
    );

    res.json({
      success: true,
      payments: result.rows
    });
  } catch (error) {
    console.error("ADMIN PAYMENTS ERROR:", error);

    res.status(500).json({
      success: false,
      message: "Unable to load payments"
    });
  }
});

router.get("/:id", async (req, res) => {
  try {
    if (!/^\d+$/.test(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment ID"
      });
    }

    const result = await pool.query(
      `SELECT
         p.*,
         c.company_name,
         c.email AS client_email,
         i.invoice_number
       FROM client_payments p
       JOIN client_accounts c ON c.id = p.client_id
       LEFT JOIN client_invoices i ON i.id = p.invoice_id
       WHERE p.id = $1`,
      [req.params.id]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: "Payment not found"
      });
    }

    res.json({
      success: true,
      payment: result.rows[0]
    });
  } catch (error) {
    console.error("ADMIN PAYMENT DETAILS ERROR:", error);

    res.status(500).json({
      success: false,
      message: "Unable to load payment details"
    });
  }
});

module.exports = router;

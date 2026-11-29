const express = require("express");
const { randomUUID } = require("crypto");
const pool = require("../config/db");
const { requireAdmin } = require("../middleware/adminMiddleware");

const router = express.Router();

router.use(requireAdmin);

// ========================================
// GET ALL INVOICES
// ========================================

router.get("/", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        i.*,
        c.company_name,
        c.contact_name,
        c.email AS client_email,
        c.phone AS client_phone
      FROM client_invoices i
      LEFT JOIN client_accounts c
        ON c.id = i.client_id
      ORDER BY i.invoice_date DESC, i.id DESC
    `);

    return res.json({
      success: true,
      invoices: result.rows
    });

  } catch (error) {
    console.error("ADMIN INVOICES ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load invoices"
    });
  }
});

// ========================================
// GET SINGLE INVOICE
// ========================================

router.get("/:id", async (req, res) => {
  try {
    if (!/^\d{1,18}$/.test(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid invoice ID"
      });
    }

    const result = await pool.query(`
      SELECT
        i.*,
        c.company_name,
        c.contact_name,
        c.email AS client_email,
        c.phone AS client_phone
      FROM client_invoices i
      LEFT JOIN client_accounts c
        ON c.id = i.client_id
      WHERE i.id = $1
    `, [req.params.id]);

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
    console.error("INVOICE DETAILS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load invoice"
    });
  }
});

// ========================================
// HELPERS
// ========================================

function validDate(value) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const date = new Date(`${value}T00:00:00Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function roundMoney(value) {
  return Math.round(
    (value + Number.EPSILON) * 100
  ) / 100;
}

// ========================================
// GENERATE INVOICE
// ========================================

router.post("/", async (req, res) => {
  let db;

  try {
    const {
      client_id,
      awb,
      description,
      subtotal,
      tax_rate,
      invoice_date,
      due_date
    } = req.body || {};

    const clientId = Number(client_id);
    const baseAmount = Number(subtotal);
    const taxRate = Number(tax_rate ?? 0);

    const invoiceAwb = String(
      awb || ""
    ).trim();

    const invoiceDescription =
      String(description || "").trim() ||
      "Courier Service Charges";

    if (
      !Number.isSafeInteger(clientId) ||
      clientId < 1 ||
      clientId > 2147483647
    ) {
      return res.status(400).json({
        success: false,
        message: "Select a valid client"
      });
    }

    if (
      subtotal === null ||
      subtotal === undefined ||
      subtotal === "" ||
      !Number.isFinite(baseAmount) ||
      baseAmount < 0.01 ||
      baseAmount > 100000000
    ) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid subtotal"
      });
    }

    if (
      !Number.isFinite(taxRate) ||
      taxRate < 0 ||
      taxRate > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid tax rate"
      });
    }

    if (
      !validDate(invoice_date) ||
      (due_date && !validDate(due_date)) ||
      (due_date && due_date < invoice_date)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid invoice or due date"
      });
    }

    if (
      invoiceAwb.length > 100 ||
      invoiceDescription.length > 2000
    ) {
      return res.status(400).json({
        success: false,
        message: "Invoice details are too long"
      });
    }

    db = await pool.connect();

    await db.query("BEGIN");

    // VERIFY CLIENT

    const clientResult = await db.query(`
      SELECT
        id,
        company_name,
        contact_name,
        status
      FROM client_accounts
      WHERE id = $1
      FOR UPDATE
    `, [clientId]);

    const client = clientResult.rows[0];

    if (!client || client.status !== "active") {
      await db.query("ROLLBACK");

      return res.status(400).json({
        success: false,
        message: "Client account is not active"
      });
    }

    // VERIFY BOOKING OWNERSHIP

    if (invoiceAwb) {
      const bookingResult = await db.query(`
        SELECT id, awb, client_id
        FROM bookings
        WHERE awb = $1
          AND client_id = $2
        FOR UPDATE
      `, [invoiceAwb, clientId]);

      if (!bookingResult.rows.length) {
        await db.query("ROLLBACK");

        return res.status(400).json({
          success: false,
          message: "AWB does not belong to selected client"
        });
      }

      // CHECK DUPLICATE INVOICE

      const duplicate = await db.query(`
        SELECT id, invoice_number
        FROM client_invoices
        WHERE client_id = $1
          AND awb = $2
          AND status <> 'Cancelled'
      `, [clientId, invoiceAwb]);

      if (duplicate.rows.length) {
        await db.query("ROLLBACK");

        return res.status(409).json({
          success: false,
          message: "Invoice already exists for this AWB"
        });
      }
    }

    // CALCULATE AMOUNTS

    const finalSubtotal = roundMoney(baseAmount);

    const taxAmount = roundMoney(
      finalSubtotal * taxRate / 100
    );

    // GENERATE INVOICE NUMBER

    const invoiceNumber =
      "MEINV-" +
      invoice_date.replace(/-/g, "") +
      "-" +
      randomUUID()
        .replace(/-/g, "")
        .slice(0, 12)
        .toUpperCase();

    // SAVE INVOICE
    // total_amount is generated by PostgreSQL.

    const result = await db.query(`
      INSERT INTO client_invoices (
        client_id,
        invoice_number,
        awb,
        customer_name,
        description,
        subtotal,
        tax_amount,
        status,
        invoice_date,
        due_date
      )
      VALUES (
        $1, $2, $3, $4, $5,
        $6, $7, $8, $9, $10
      )
      RETURNING *
    `, [
      clientId,
      invoiceNumber,
      invoiceAwb || null,
      client.company_name || client.contact_name,
      invoiceDescription,
      finalSubtotal,
      taxAmount,
      "Unpaid",
      invoice_date,
      due_date || null
    ]);

    await db.query("COMMIT");

    return res.status(201).json({
      success: true,
      message: "Invoice generated successfully",
      invoice: result.rows[0]
    });

  } catch (error) {
    if (db) {
      await db.query("ROLLBACK").catch(() => {});
    }

    console.error("GENERATE INVOICE ERROR:", error);

    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Duplicate invoice record"
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to generate invoice"
    });

  } finally {
    if (db) {
      db.release();
    }
  }
});

module.exports = router;

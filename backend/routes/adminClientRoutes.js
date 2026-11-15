
const express = require("express");
const bcrypt = require("bcryptjs");
const pool = require("../config/db");

const router = express.Router();

// GET ALL CLIENTS
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT id, company_name, contact_name,
             email, phone, status, created_by,
             created_at
      FROM client_accounts
      ORDER BY created_at DESC
    `);

    return res.json({
      success: true,
      clients: result.rows
    });
  } catch (error) {
    console.error("GET CLIENTS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch clients"
    });
  }
});

// GET SINGLE CLIENT
router.get("/:id", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, company_name, contact_name,
              email, phone, status, created_by,
              created_at
       FROM client_accounts
       WHERE id = $1`,
      [req.params.id]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: "Client not found"
      });
    }

    return res.json({
      success: true,
      client: result.rows[0]
    });
  } catch (error) {
    console.error("GET CLIENT ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch client"
    });
  }
});

// ADMIN CREATE CLIENT
router.post("/", async (req, res) => {
  try {
    const company_name = String(
      req.body.company_name || ""
    ).trim();

    const contact_name = String(
      req.body.contact_name || ""
    ).trim();

    const email = String(
      req.body.email || ""
    ).trim().toLowerCase();

    const phone = String(req.body.phone || "").trim();
    const password = String(req.body.password || "");

    if (
      company_name.length < 2 ||
      company_name.length > 160 ||
      contact_name.length < 2 ||
      contact_name.length > 120 ||
      email.length > 255 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      (phone && !/^\+?[0-9]{10,15}$/.test(phone)) ||
      password.length < 12 ||
      password.length > 128
    ) {
      return res.status(400).json({
        success: false,
        message: "Enter valid client details and password"
      });
    }

    const hash = await bcrypt.hash(password, 12);

    const result = await pool.query(
      `INSERT INTO client_accounts
       (company_name, contact_name, email, phone,
        password_hash, status, created_by)
       VALUES ($1,$2,$3,$4,$5,'active','admin')
       RETURNING id, company_name, contact_name,
                 email, phone, status, created_by,
                 created_at`,
      [company_name, contact_name, email, phone, hash]
    );

    return res.status(201).json({
      success: true,
      message: "Client account created successfully",
      client: result.rows[0]
    });
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Email already registered"
      });
    }

    console.error("CREATE CLIENT ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create client"
    });
  }
});

// APPROVE OR SUSPEND CLIENT
router.patch("/:id/status", async (req, res) => {
  const { status } = req.body;

  if (!["active", "suspended"].includes(status)) {
    return res.status(400).json({
      success: false,
      message: "Invalid client status"
    });
  }

  try {
    const result = await pool.query(
      `UPDATE client_accounts
       SET status = $1
       WHERE id = $2
       RETURNING id, company_name, contact_name,
                 email, phone, status, created_by,
                 created_at`,
      [status, req.params.id]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: "Client not found"
      });
    }

    return res.json({
      success: true,
      message: "Client status updated successfully",
      client: result.rows[0]
    });
  } catch (error) {
    console.error("UPDATE CLIENT ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update client"
    });
  }
});

module.exports = router;

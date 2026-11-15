
const express = require("express");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const pool = require("../config/db");

const router = express.Router();

const SETTING_KEYS = [
  "email_booking",
  "email_delivery",
  "email_billing",
  "email_support"
];

function validId(value) {
  const id = Number(value);

  return (
    /^\d+$/.test(String(value)) &&
    Number.isSafeInteger(id) &&
    id > 0
  );
}

// =====================================
// CLIENT AUTHENTICATION
// =====================================
async function requireClient(req, res, next) {
  const [scheme, token] =
    (req.headers.authorization || "").split(" ");

  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({
      success: false,
      message: "Client login required"
    });
  }

  let payload;

  try {
    payload = jwt.verify(
      token,
      process.env.JWT_SECRET,
      {
        algorithms: ["HS256"],
        issuer: "mumbai-express",
        audience: "client-portal"
      }
    );
  } catch {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired client session"
    });
  }

  if (
    payload.role !== "client" ||
    !validId(payload.sub)
  ) {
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
    console.error("CLIENT SETTINGS AUTH ERROR:", error);

    return res.status(503).json({
      success: false,
      message: "Unable to verify client account"
    });
  }
}

router.use(requireClient);

// =====================================
// GET NOTIFICATION SETTINGS
// GET /api/client/settings
// =====================================
router.get("/settings", async (req, res) => {
  try {
    const result = await pool.query(
      `INSERT INTO client_settings (client_id)
       VALUES ($1)
       ON CONFLICT (client_id)
       DO UPDATE SET client_id = EXCLUDED.client_id
       RETURNING
         email_booking,
         email_delivery,
         email_billing,
         email_support`,
      [req.client.id]
    );

    return res.json({
      success: true,
      settings: result.rows[0]
    });
  } catch (error) {
    console.error("GET CLIENT SETTINGS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load settings"
    });
  }
});

// =====================================
// UPDATE NOTIFICATION SETTINGS
// PATCH /api/client/settings
// =====================================
router.patch("/settings", async (req, res) => {
  const values = SETTING_KEYS.map(
    key => req.body?.[key]
  );

  if (
    !values.every(value => typeof value === "boolean")
  ) {
    return res.status(400).json({
      success: false,
      message: "All notification settings must be true or false"
    });
  }

  try {
    const result = await pool.query(
      `INSERT INTO client_settings (
         client_id,
         email_booking,
         email_delivery,
         email_billing,
         email_support
       )
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (client_id)
       DO UPDATE SET
         email_booking = EXCLUDED.email_booking,
         email_delivery = EXCLUDED.email_delivery,
         email_billing = EXCLUDED.email_billing,
         email_support = EXCLUDED.email_support,
         updated_at = NOW()
       RETURNING
         email_booking,
         email_delivery,
         email_billing,
         email_support`,
      [req.client.id, ...values]
    );

    return res.json({
      success: true,
      message: "Notification settings updated successfully",
      settings: result.rows[0]
    });
  } catch (error) {
    console.error("UPDATE CLIENT SETTINGS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update settings"
    });
  }
});

// =====================================
// CHANGE CLIENT PASSWORD
// POST /api/client/change-password
// =====================================
router.post("/change-password", async (req, res) => {
  const currentPassword = req.body?.current_password;
  const newPassword = req.body?.new_password;

  if (
    typeof currentPassword !== "string" ||
    !currentPassword ||
    typeof newPassword !== "string" ||
    newPassword.length < 8 ||
    newPassword.length > 72
  ) {
    return res.status(400).json({
      success: false,
      message: "Enter current password and a new password of 8 to 72 characters"
    });
  }

  if (currentPassword === newPassword) {
    return res.status(400).json({
      success: false,
      message: "New password must be different from current password"
    });
  }

  let db;

  try {
    db = await pool.connect();

    await db.query("BEGIN");

    const result = await db.query(
      `SELECT id, password_hash
       FROM client_accounts
       WHERE id = $1
         AND status = 'active'
       FOR UPDATE`,
      [req.client.id]
    );

    const client = result.rows[0];

    if (!client) {
      await db.query("ROLLBACK");

      return res.status(404).json({
        success: false,
        message: "Active client account not found"
      });
    }

    const validPassword = await bcrypt.compare(
      currentPassword,
      client.password_hash
    );

    if (!validPassword) {
      await db.query("ROLLBACK");

      return res.status(400).json({
        success: false,
        message: "Current password is incorrect"
      });
    }

    const samePassword = await bcrypt.compare(
      newPassword,
      client.password_hash
    );

    if (samePassword) {
      await db.query("ROLLBACK");

      return res.status(400).json({
        success: false,
        message: "Please choose a different password"
      });
    }

    const newHash = await bcrypt.hash(newPassword, 12);

    await db.query(
      `UPDATE client_accounts
       SET password_hash = $1
       WHERE id = $2`,
      [newHash, client.id]
    );

    await db.query("COMMIT");

    return res.json({
      success: true,
      message: "Password changed successfully. Please log in again."
    });
  } catch (error) {
    if (db) {
      try {
        await db.query("ROLLBACK");
      } catch (rollbackError) {
        console.error(
          "PASSWORD ROLLBACK ERROR:",
          rollbackError
        );
      }
    }

    console.error("CLIENT PASSWORD CHANGE ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to change password"
    });
  } finally {
    if (db) db.release();
  }
});

module.exports = router;

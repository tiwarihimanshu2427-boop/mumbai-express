
const express = require("express");
const jwt = require("jsonwebtoken");
const pool = require("../config/db");

const router = express.Router();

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

  const id = Number(payload.sub);

  if (
    payload.role !== "client" ||
    !/^[1-9]\d*$/.test(String(payload.sub)) ||
    !Number.isSafeInteger(id)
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
      [id]
    );

    const client = result.rows[0];

    if (!client || client.status !== "active") {
      return res.status(403).json({
        success: false,
        message: "Client account is not active"
      });
    }

    req.client = client;
    next();
  } catch (error) {
    console.error("CLIENT NOTIFICATION AUTH ERROR:", error);

    return res.status(503).json({
      success: false,
      message: "Unable to verify client account"
    });
  }
}

router.use(requireClient);

// GET NOTIFICATIONS
router.get("/", async (req, res) => {
  try {
    const [result, count] = await Promise.all([
      pool.query(
        `SELECT
           id, title, message,
           notification_type, reference_id,
           is_read, created_at
         FROM portal_notifications
         WHERE recipient_role = 'client'
           AND client_id = $1
         ORDER BY created_at DESC, id DESC
         LIMIT 100`,
        [req.client.id]
      ),
      pool.query(
        `SELECT COUNT(*)::int AS unread
         FROM portal_notifications
         WHERE recipient_role = 'client'
           AND client_id = $1
           AND is_read = FALSE`,
        [req.client.id]
      )
    ]);

    return res.json({
      success: true,
      notifications: result.rows,
      unread: count.rows[0].unread
    });
  } catch (error) {
    console.error("CLIENT NOTIFICATIONS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load notifications"
    });
  }
});

// MARK ALL AS READ
router.patch("/read-all", async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE portal_notifications
       SET is_read = TRUE
       WHERE recipient_role = 'client'
         AND client_id = $1
         AND is_read = FALSE`,
      [req.client.id]
    );

    return res.json({
      success: true,
      updated: result.rowCount
    });
  } catch (error) {
    console.error("CLIENT MARK ALL ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update notifications"
    });
  }
});

// MARK ONE AS READ
router.patch("/:id/read", async (req, res) => {
  if (!/^[1-9]\d*$/.test(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid notification ID"
    });
  }

  try {
    const result = await pool.query(
      `UPDATE portal_notifications
       SET is_read = TRUE
       WHERE id = $1
         AND recipient_role = 'client'
         AND client_id = $2
       RETURNING id`,
      [req.params.id, req.client.id]
    );

    if (!result.rowCount) {
      return res.status(404).json({
        success: false,
        message: "Notification not found"
      });
    }

    return res.json({
      success: true,
      message: "Notification marked as read"
    });
  } catch (error) {
    console.error("CLIENT MARK READ ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update notification"
    });
  }
});

module.exports = router;

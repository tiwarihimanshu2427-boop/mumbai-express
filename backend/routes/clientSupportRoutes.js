
const express = require("express");
const jwt = require("jsonwebtoken");
const pool = require("../config/db");

const router = express.Router();

// =====================================
// CONFIGURATION
// =====================================
const categories = [
  "General",
  "Booking",
  "Pickup",
  "Delivery",
  "Billing",
  "Technical"
];

const priorities = [
  "Low",
  "Normal",
  "High"
];

const validId = (value) => {
  const id = Number(value);

  return (
    /^\d+$/.test(String(value)) &&
    Number.isSafeInteger(id) &&
    id > 0
  );
};

const cleanText = (value) =>
  typeof value === "string" ? value.trim() : "";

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

  if (payload.role !== "client" || !validId(payload.sub)) {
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
    console.error("CLIENT SUPPORT AUTH ERROR:", error);

    return res.status(503).json({
      success: false,
      message: "Unable to verify client account"
    });
  }
}

router.use(requireClient);

// =====================================
// GET ALL CLIENT SUPPORT TICKETS
// GET /api/client/support
// =====================================
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         id,
         subject,
         category,
         priority,
         awb,
         status,
         created_at,
         updated_at
       FROM client_support_tickets
       WHERE client_id = $1
       ORDER BY created_at DESC, id DESC`,
      [req.client.id]
    );

    return res.json({
      success: true,
      tickets: result.rows,
      total: result.rowCount
    });
  } catch (error) {
    console.error("CLIENT SUPPORT LIST ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load support tickets"
    });
  }
});

// =====================================
// CREATE SUPPORT TICKET
// POST /api/client/support
// =====================================
router.post("/", async (req, res) => {
  const subject = cleanText(req.body.subject);
  const category = cleanText(req.body.category) || "General";
  const priority = cleanText(req.body.priority) || "Normal";
  const awb = cleanText(req.body.awb);
  const message = cleanText(req.body.message);

  if (subject.length < 3 || subject.length > 200) {
    return res.status(400).json({
      success: false,
      message: "Subject must contain 3 to 200 characters"
    });
  }

  if (!categories.includes(category)) {
    return res.status(400).json({
      success: false,
      message: "Invalid support category"
    });
  }

  if (!priorities.includes(priority)) {
    return res.status(400).json({
      success: false,
      message: "Invalid ticket priority"
    });
  }

  if (awb.length > 100) {
    return res.status(400).json({
      success: false,
      message: "AWB cannot exceed 100 characters"
    });
  }

  if (message.length < 5 || message.length > 10000) {
    return res.status(400).json({
      success: false,
      message: "Message must contain 5 to 10000 characters"
    });
  }

  let db;

  try {
    db = await pool.connect();

    await db.query("BEGIN");

    const ticketResult = await db.query(
      `INSERT INTO client_support_tickets
       (
         client_id,
         subject,
         category,
         priority,
         awb
       )
       VALUES ($1, $2, $3, $4, $5)
       RETURNING
         id,
         subject,
         category,
         priority,
         awb,
         status,
         created_at,
         updated_at`,
      [
        req.client.id,
        subject,
        category,
        priority,
        awb || null
      ]
    );

    const ticket = ticketResult.rows[0];

    const messageResult = await db.query(
      `INSERT INTO client_support_messages
       (
         ticket_id,
         sender_role,
         message
       )
       VALUES ($1, 'client', $2)
       RETURNING
         id,
         sender_role,
         message,
         created_at`,
      [ticket.id, message]
    );

    await db.query("COMMIT");

    return res.status(201).json({
      success: true,
      message: "Support ticket created successfully",
      ticket: {
        ...ticket,
        messages: messageResult.rows
      }
    });
  } catch (error) {
    if (db) {
      try {
        await db.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("SUPPORT ROLLBACK ERROR:", rollbackError);
      }
    }

    console.error("CREATE SUPPORT TICKET ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create support ticket"
    });
  } finally {
    if (db) db.release();
  }
});

// =====================================
// GET SINGLE TICKET WITH MESSAGES
// GET /api/client/support/:id
// =====================================
router.get("/:id", async (req, res) => {
  if (!validId(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid ticket ID"
    });
  }

  try {
    const ticketResult = await pool.query(
      `SELECT
         id,
         client_id,
         subject,
         category,
         priority,
         awb,
         status,
         created_at,
         updated_at
       FROM client_support_tickets
       WHERE id = $1
         AND client_id = $2`,
      [req.params.id, req.client.id]
    );

    if (!ticketResult.rows.length) {
      return res.status(404).json({
        success: false,
        message: "Ticket not found"
      });
    }

    const messagesResult = await pool.query(
      `SELECT
         id,
         sender_role,
         message,
         created_at
       FROM client_support_messages
       WHERE ticket_id = $1
       ORDER BY created_at ASC, id ASC`,
      [req.params.id]
    );

    return res.json({
      success: true,
      ticket: {
        ...ticketResult.rows[0],
        messages: messagesResult.rows
      }
    });
  } catch (error) {
    console.error("CLIENT SUPPORT DETAILS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load ticket details"
    });
  }
});

// =====================================
// CLIENT REPLY TO TICKET
// POST /api/client/support/:id/reply
// =====================================
router.post("/:id/reply", async (req, res) => {
  const message = cleanText(req.body.message);

  if (!validId(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid ticket ID"
    });
  }

  if (message.length < 1 || message.length > 10000) {
    return res.status(400).json({
      success: false,
      message: "Reply must contain 1 to 10000 characters"
    });
  }

  let db;

  try {
    db = await pool.connect();

    await db.query("BEGIN");

    const ticketResult = await db.query(
      `SELECT id, status
       FROM client_support_tickets
       WHERE id = $1
         AND client_id = $2
       FOR UPDATE`,
      [req.params.id, req.client.id]
    );

    const ticket = ticketResult.rows[0];

    if (!ticket) {
      await db.query("ROLLBACK");

      return res.status(404).json({
        success: false,
        message: "Ticket not found"
      });
    }

    if (ticket.status === "Closed") {
      await db.query("ROLLBACK");

      return res.status(409).json({
        success: false,
        message: "Closed tickets cannot receive replies"
      });
    }

    const replyResult = await db.query(
      `INSERT INTO client_support_messages
       (
         ticket_id,
         sender_role,
         message
       )
       VALUES ($1, 'client', $2)
       RETURNING
         id,
         sender_role,
         message,
         created_at`,
      [ticket.id, message]
    );

    const updatedTicket = await db.query(
      `UPDATE client_support_tickets
       SET
         status = CASE
           WHEN status = 'Resolved' THEN 'Open'
           ELSE status
         END,
         updated_at = NOW()
       WHERE id = $1
       RETURNING
         id,
         subject,
         category,
         priority,
         awb,
         status,
         created_at,
         updated_at`,
      [ticket.id]
    );

    await db.query("COMMIT");

    return res.status(201).json({
      success: true,
      message: "Reply sent successfully",
      reply: replyResult.rows[0],
      ticket: updatedTicket.rows[0]
    });
  } catch (error) {
    if (db) {
      try {
        await db.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("REPLY ROLLBACK ERROR:", rollbackError);
      }
    }

    console.error("CLIENT SUPPORT REPLY ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to send reply"
    });
  } finally {
    if (db) db.release();
  }
});

module.exports = router;

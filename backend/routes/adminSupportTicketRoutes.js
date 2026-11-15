
const express = require("express");
const pool = require("../config/db");

const router = express.Router();

// =====================================
// ADMIN SUPPORT CONFIGURATION
// =====================================

const statuses = [
  "Open",
  "In Progress",
  "Resolved",
  "Closed"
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

// IMPORTANT:
// Mount this router with requireAdmin in app.js:
// app.use(
//   "/api/administration/support-tickets",
//   requireAdmin,
//   adminSupportTicketRoutes
// );

// =====================================
// GET ALL CLIENT SUPPORT TICKETS
// GET /api/administration/support-tickets
// =====================================

router.get("/", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         t.id,
         t.client_id,
         t.subject,
         t.category,
         t.priority,
         t.awb,
         t.status,
         t.created_at,
         t.updated_at,
         c.company_name,
         c.email AS client_email
       FROM client_support_tickets t
       JOIN client_accounts c
         ON c.id = t.client_id
       ORDER BY
         t.created_at DESC,
         t.id DESC`
    );

    return res.json({
      success: true,
      tickets: result.rows,
      total: result.rowCount
    });
  } catch (error) {
    console.error(
      "ADMIN SUPPORT LIST ERROR:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Unable to load support tickets"
    });
  }
});

// =====================================
// GET SINGLE TICKET WITH MESSAGES
// GET /api/administration/support-tickets/:id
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
         t.id,
         t.client_id,
         t.subject,
         t.category,
         t.priority,
         t.awb,
         t.status,
         t.created_at,
         t.updated_at,
         c.company_name,
         c.email AS client_email
       FROM client_support_tickets t
       JOIN client_accounts c
         ON c.id = t.client_id
       WHERE t.id = $1`,
      [req.params.id]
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
       ORDER BY
         created_at ASC,
         id ASC`,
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
    console.error(
      "ADMIN SUPPORT DETAILS ERROR:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Unable to load ticket details"
    });
  }
});

// =====================================
// ADMIN REPLY TO SUPPORT TICKET
// POST /api/administration/support-tickets/:id/reply
// =====================================

router.post("/:id/reply", async (req, res) => {
  const message = cleanText(req.body?.message);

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
      `SELECT
         id,
         status
       FROM client_support_tickets
       WHERE id = $1
       FOR UPDATE`,
      [req.params.id]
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
        message: "Reopen the ticket before replying"
      });
    }

    const replyResult = await db.query(
      `INSERT INTO client_support_messages
       (
         ticket_id,
         sender_role,
         message
       )
       VALUES ($1, 'admin', $2)
       RETURNING
         id,
         ticket_id,
         sender_role,
         message,
         created_at`,
      [ticket.id, message]
    );

    const updatedTicket = await db.query(
      `UPDATE client_support_tickets
       SET
         status = CASE
           WHEN status = 'Open'
             THEN 'In Progress'
           ELSE status
         END,
         updated_at = NOW()
       WHERE id = $1
       RETURNING
         id,
         client_id,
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
      message: "Admin reply sent successfully",
      reply: replyResult.rows[0],
      ticket: updatedTicket.rows[0]
    });
  } catch (error) {
    if (db) {
      try {
        await db.query("ROLLBACK");
      } catch (rollbackError) {
        console.error(
          "ADMIN SUPPORT ROLLBACK ERROR:",
          rollbackError
        );
      }
    }

    console.error(
      "ADMIN SUPPORT REPLY ERROR:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Unable to send admin reply"
    });
  } finally {
    if (db) {
      db.release();
    }
  }
});

// =====================================
// UPDATE SUPPORT TICKET STATUS
// PATCH /api/administration/support-tickets/:id/status
// =====================================

router.patch("/:id/status", async (req, res) => {
  const status = cleanText(req.body?.status);

  if (!validId(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid ticket ID"
    });
  }

  if (!statuses.includes(status)) {
    return res.status(400).json({
      success: false,
      message: "Invalid ticket status"
    });
  }

  try {
    const result = await pool.query(
      `UPDATE client_support_tickets
       SET
         status = $1,
         updated_at = NOW()
       WHERE id = $2
       RETURNING
         id,
         client_id,
         subject,
         category,
         priority,
         awb,
         status,
         created_at,
         updated_at`,
      [status, req.params.id]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: "Ticket not found"
      });
    }

    return res.json({
      success: true,
      message: "Ticket status updated successfully",
      ticket: result.rows[0]
    });
  } catch (error) {
    console.error(
      "ADMIN SUPPORT STATUS ERROR:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Unable to update ticket status"
    });
  }
});

module.exports = router;

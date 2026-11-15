
const crypto = require("crypto");
const pool = require("../config/db");

const TICKET_COLUMNS = `
  id,
  ticket_no AS "ticketNo",
  customer_name AS "customerName",
  phone,
  email,
  awb,
  subject,
  category,
  priority,
  description,
  status,
  created_at AS "createdAt",
  updated_at AS "updatedAt"
`;

const REPLY_COLUMNS = `
  id,
  ticket_id AS "ticketId",
  sender,
  message,
  created_at AS "createdAt"
`;

const statuses = [
  "Open",
  "In Progress",
  "Resolved",
  "Closed"
];

const priorities = [
  "Low",
  "Medium",
  "High",
  "Urgent"
];

const categories = [
  "Delivery Delay",
  "Lost Shipment",
  "Damaged Parcel",
  "Pickup Issue",
  "Payment Issue",
  "Tracking Issue",
  "POD Request",
  "Other"
];

function validId(value) {
  return /^[1-9]\d*$/.test(String(value));
}

function validateTicket(body) {
  if (!String(body.customerName || "").trim()) {
    return "Customer name is required";
  }

  if (!/^\d{10}$/.test(String(body.phone || ""))) {
    return "Valid 10-digit mobile number is required";
  }

  if (!String(body.subject || "").trim()) {
    return "Ticket subject is required";
  }

  if (!String(body.description || "").trim()) {
    return "Complaint description is required";
  }

  if (
    body.category !== undefined &&
    !categories.includes(body.category)
  ) {
    return "Invalid ticket category";
  }

  if (
    body.priority !== undefined &&
    !priorities.includes(body.priority)
  ) {
    return "Invalid ticket priority";
  }

  return null;
}

function normalizeReply(reply) {
  return {
    ...reply,
    id: String(reply.id),
    ticketId: String(reply.ticketId)
  };
}

function normalizeTicket(ticket, replies = []) {
  return {
    ...ticket,
    id: String(ticket.id),
    replies: replies.map(normalizeReply)
  };
}

async function getReplies(ticketId) {
  const result = await pool.query(
    `SELECT ${REPLY_COLUMNS}
     FROM support_ticket_replies
     WHERE ticket_id = $1
     ORDER BY id ASC`,
    [ticketId]
  );

  return result.rows;
}

// GET ALL TICKETS

exports.getTickets = async (req, res) => {
  try {
    const [ticketResult, replyResult] = await Promise.all([
      pool.query(
        `SELECT ${TICKET_COLUMNS}
         FROM support_tickets
         ORDER BY id DESC`
      ),
      pool.query(
        `SELECT ${REPLY_COLUMNS}
         FROM support_ticket_replies
         ORDER BY id ASC`
      )
    ]);

    const replyMap = new Map();

    for (const reply of replyResult.rows) {
      const key = String(reply.ticketId);

      if (!replyMap.has(key)) {
        replyMap.set(key, []);
      }

      replyMap.get(key).push(reply);
    }

    const tickets = ticketResult.rows.map((ticket) =>
      normalizeTicket(
        ticket,
        replyMap.get(String(ticket.id)) || []
      )
    );

    return res.json({
      success: true,
      tickets
    });
  } catch (error) {
    console.error("GET SUPPORT TICKETS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load support tickets"
    });
  }
};

// CREATE TICKET

exports.createTicket = async (req, res) => {
  try {
    const error = validateTicket(req.body);

    if (error) {
      return res.status(400).json({
        success: false,
        message: error
      });
    }

    const ticketNo =
      `ME-TKT-${Date.now()}-${crypto
        .randomBytes(3)
        .toString("hex")
        .toUpperCase()}`;

    const result = await pool.query(
      `INSERT INTO support_tickets (
        ticket_no,
        customer_name,
        phone,
        email,
        awb,
        subject,
        category,
        priority,
        description,
        status
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
      RETURNING ${TICKET_COLUMNS}`,
      [
        ticketNo,
        req.body.customerName.trim(),
        String(req.body.phone).trim(),
        req.body.email || null,
        req.body.awb || "",
        req.body.subject.trim(),
        req.body.category || "Other",
        req.body.priority || "Medium",
        req.body.description.trim(),
        "Open"
      ]
    );

    return res.status(201).json({
      success: true,
      message: "Support ticket created successfully",
      ticket: normalizeTicket(result.rows[0])
    });
  } catch (error) {
    console.error("CREATE SUPPORT TICKET ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create support ticket"
    });
  }
};

// UPDATE TICKET / STATUS

exports.updateTicket = async (req, res) => {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid ticket ID"
      });
    }

    const existing = await pool.query(
      `SELECT ${TICKET_COLUMNS}
       FROM support_tickets
       WHERE id = $1`,
      [req.params.id]
    );

    if (!existing.rowCount) {
      return res.status(404).json({
        success: false,
        message: "Ticket not found"
      });
    }

    const current = existing.rows[0];

    const data = {
      customerName:
        req.body.customerName ?? current.customerName,
      phone: req.body.phone ?? current.phone,
      email: req.body.email ?? current.email,
      awb: req.body.awb ?? current.awb,
      subject: req.body.subject ?? current.subject,
      category: req.body.category ?? current.category,
      priority: req.body.priority ?? current.priority,
      description:
        req.body.description ?? current.description,
      status: req.body.status ?? current.status
    };

    const error = validateTicket(data);

    if (error) {
      return res.status(400).json({
        success: false,
        message: error
      });
    }

    if (!statuses.includes(data.status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid ticket status"
      });
    }

    const result = await pool.query(
      `UPDATE support_tickets
       SET customer_name = $1,
           phone = $2,
           email = $3,
           awb = $4,
           subject = $5,
           category = $6,
           priority = $7,
           description = $8,
           status = $9,
           updated_at = NOW()
       WHERE id = $10
       RETURNING ${TICKET_COLUMNS}`,
      [
        String(data.customerName).trim(),
        String(data.phone).trim(),
        data.email || null,
        data.awb || "",
        String(data.subject).trim(),
        data.category,
        data.priority,
        String(data.description).trim(),
        data.status,
        req.params.id
      ]
    );

    const replies = await getReplies(req.params.id);

    return res.json({
      success: true,
      message: "Ticket updated successfully",
      ticket: normalizeTicket(result.rows[0], replies)
    });
  } catch (error) {
    console.error("UPDATE SUPPORT TICKET ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update support ticket"
    });
  }
};

// DELETE TICKET

exports.deleteTicket = async (req, res) => {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid ticket ID"
      });
    }

    const result = await pool.query(
      `DELETE FROM support_tickets
       WHERE id = $1
       RETURNING id`,
      [req.params.id]
    );

    if (!result.rowCount) {
      return res.status(404).json({
        success: false,
        message: "Ticket not found"
      });
    }

    return res.json({
      success: true,
      message: "Ticket deleted successfully"
    });
  } catch (error) {
    console.error("DELETE SUPPORT TICKET ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete support ticket"
    });
  }
};

// ADD SUPPORT REPLY

exports.addTicketReply = async (req, res) => {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid ticket ID"
      });
    }

    const message = String(req.body.message || "").trim();
    const sender = String(
      req.body.sender || "Support Team"
    ).trim();

    if (!message) {
      return res.status(400).json({
        success: false,
        message: "Reply cannot be empty"
      });
    }

    const ticket = await pool.query(
      `SELECT id
       FROM support_tickets
       WHERE id = $1`,
      [req.params.id]
    );

    if (!ticket.rowCount) {
      return res.status(404).json({
        success: false,
        message: "Ticket not found"
      });
    }

    const result = await pool.query(
      `INSERT INTO support_ticket_replies
       (ticket_id, sender, message)
       VALUES ($1, $2, $3)
       RETURNING ${REPLY_COLUMNS}`,
      [req.params.id, sender, message]
    );

    await pool.query(
      `UPDATE support_tickets
       SET updated_at = NOW()
       WHERE id = $1`,
      [req.params.id]
    );

    return res.status(201).json({
      success: true,
      message: "Reply added successfully",
      reply: normalizeReply(result.rows[0])
    });
  } catch (error) {
    console.error("ADD SUPPORT REPLY ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to add support reply"
    });
  }
};

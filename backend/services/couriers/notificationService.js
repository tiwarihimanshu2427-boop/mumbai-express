
const pool = require("../../config/db");

const allowedTypes = [
  "general",
  "booking",
  "pickup",
  "wallet",
  "payment",
  "invoice",
  "support"
];

async function createNotification({
  clientId = null,
  recipientRole = "client",
  title,
  message,
  type = "general",
  referenceId = null
}, db = pool) {
  if (!["client", "admin"].includes(recipientRole)) {
    throw new Error("Invalid notification recipient");
  }

  const id = Number(clientId);

  if (
    recipientRole === "client" &&
    (!Number.isSafeInteger(id) || id <= 0)
  ) {
    throw new Error("Valid client ID required");
  }

  if (recipientRole === "admin" && clientId !== null) {
    throw new Error("Admin notifications cannot specify clientId");
  }

  const cleanTitle = String(title ?? "").trim();
  const cleanMessage = String(message ?? "").trim();

  if (
    !cleanTitle ||
    cleanTitle.length > 200 ||
    !cleanMessage ||
    cleanMessage.length > 5000
  ) {
    throw new Error("Invalid notification content");
  }

  if (!allowedTypes.includes(type)) {
    throw new Error("Invalid notification type");
  }

  const result = await db.query(
    `INSERT INTO portal_notifications (
       client_id,
       recipient_role,
       title,
       message,
       notification_type,
       reference_id
     )
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [
      recipientRole === "client" ? id : null,
      recipientRole,
      cleanTitle,
      cleanMessage,
      type,
      referenceId == null
        ? null
        : String(referenceId).slice(0, 100)
    ]
  );

  return result.rows[0];
}

module.exports = { createNotification };

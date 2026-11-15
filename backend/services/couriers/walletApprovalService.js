
const pool = require("../config/db");

const VALID_STATUSES = ["Approved", "Rejected"];

async function reviewWalletRecharge({
  requestId,
  status,
  adminRemarks
}) {
  if (!/^[1-9]\d*$/.test(String(requestId))) {
    const error = new Error("Invalid recharge request ID");
    error.statusCode = 400;
    throw error;
  }

  if (!VALID_STATUSES.includes(status)) {
    const error = new Error("Invalid recharge status");
    error.statusCode = 400;
    throw error;
  }

  const remarks = String(adminRemarks || "").trim();

  if (remarks.length < 5 || remarks.length > 1000) {
    const error = new Error(
      "Enter verification or rejection details (5–1000 characters)"
    );
    error.statusCode = 400;
    throw error;
  }

  const db = await pool.connect();

  try {
    await db.query("BEGIN");

    const requestResult = await db.query(
      `SELECT *
       FROM wallet_recharge_requests
       WHERE id = $1
       FOR UPDATE`,
      [requestId]
    );

    const recharge = requestResult.rows[0];

    if (!recharge) {
      const error = new Error("Recharge request not found");
      error.statusCode = 404;
      throw error;
    }

    if (recharge.status !== "Pending") {
      const error = new Error(
        "This recharge request has already been reviewed"
      );
      error.statusCode = 409;
      throw error;
    }

    if (status === "Approved") {
      await db.query(
        `INSERT INTO client_wallets (client_id)
         VALUES ($1)
         ON CONFLICT (client_id) DO NOTHING`,
        [recharge.client_id]
      );

      const walletResult = await db.query(
        `UPDATE client_wallets
         SET balance = balance + $1,
             updated_at = NOW()
         WHERE client_id = $2
         RETURNING id, balance`,
        [recharge.amount, recharge.client_id]
      );

      await db.query(
        `INSERT INTO wallet_transactions (
           client_id,
           recharge_request_id,
           type,
           amount,
           reference,
           description
         )
         VALUES (
           $1, $2, 'Credit', $3, $4,
           'Approved wallet recharge'
         )`,
        [
          recharge.client_id,
          recharge.id,
          recharge.amount,
          recharge.payment_reference
        ]
      );

      await db.query(
        `INSERT INTO client_payments (
           client_id,
           recharge_request_id,
           payment_id,
           transaction_id,
           reference,
           payment_method,
           amount,
           status,
           description,
           verified_at
         )
         VALUES (
           $1, $2, $3, NULL, $4,
           'Other', $5, 'Success',
           'Verified wallet recharge',
           NOW()
         )`,
        [
          recharge.client_id,
          recharge.id,
          `ME-PAY-${recharge.id}`,
          recharge.payment_reference,
          recharge.amount
        ]
      );

      if (!walletResult.rowCount) {
        throw new Error("Unable to update client wallet");
      }
    }

    const updateResult = await db.query(
      `UPDATE wallet_recharge_requests
       SET status = $1,
           admin_remarks = $2,
           reviewed_at = NOW()
       WHERE id = $3
       RETURNING *`,
      [status, remarks, recharge.id]
    );

    await db.query("COMMIT");

    return {
      success: true,
      message:
        status === "Approved"
          ? "Recharge approved and wallet credited successfully"
          : "Recharge request rejected successfully",
      recharge: updateResult.rows[0]
    };
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  } finally {
    db.release();
  }
}

module.exports = {
  reviewWalletRecharge
};

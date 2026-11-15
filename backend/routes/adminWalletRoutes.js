
const express = require("express");
const pool = require("../config/db");

const router = express.Router();

function validId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0;
}

// =====================================
// GET ALL CLIENT WALLETS
// =====================================
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         c.id AS client_id,
         c.company_name,
         c.email,
         COALESCE(w.balance, 0) AS balance
       FROM client_accounts c
       LEFT JOIN client_wallets w
         ON w.client_id = c.id
       ORDER BY c.company_name`
    );

    return res.json({
      success: true,
      wallets: result.rows
    });
  } catch (error) {
    console.error("ADMIN WALLETS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load client wallets"
    });
  }
});

// =====================================
// GET RECHARGE REQUESTS
// =====================================
router.get("/recharge-requests", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         r.*,
         c.company_name,
         c.email AS client_email
       FROM wallet_recharge_requests r
       JOIN client_accounts c
         ON c.id = r.client_id
       ORDER BY r.created_at DESC, r.id DESC`
    );

    return res.json({
      success: true,
      recharges: result.rows
    });
  } catch (error) {
    console.error("ADMIN RECHARGES ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load recharge requests"
    });
  }
});

// =====================================
// APPROVE OR REJECT RECHARGE
// =====================================
router.patch(
  "/recharge-requests/:id/status",
  async (req, res) => {
    const {
      status,
      admin_remarks,
      payment_verified
    } = req.body || {};

    if (!validId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid recharge request ID"
      });
    }

    if (!["Approved", "Rejected"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid recharge status"
      });
    }

    const remarks = String(admin_remarks || "").trim();

    if (remarks.length > 2000) {
      return res.status(400).json({
        success: false,
        message: "Admin remarks are too long"
      });
    }

    if (status === "Approved") {
      if (!remarks) {
        return res.status(400).json({
          success: false,
          message: "Payment verification details are required"
        });
      }

      if (payment_verified !== true) {
        return res.status(400).json({
          success: false,
          message: "Confirm payment verification before approval"
        });
      }
    }

    let db;

    try {
      db = await pool.connect();
      await db.query("BEGIN");

      const rechargeResult = await db.query(
        `SELECT *
         FROM wallet_recharge_requests
         WHERE id = $1
         FOR UPDATE`,
        [req.params.id]
      );

      const recharge = rechargeResult.rows[0];

      if (!recharge) {
        await db.query("ROLLBACK");

        return res.status(404).json({
          success: false,
          message: "Recharge request not found"
        });
      }

      if (recharge.status !== "Pending") {
        await db.query("ROLLBACK");

        return res.status(409).json({
          success: false,
          message: "Recharge request already reviewed"
        });
      }

      if (status === "Approved") {
        await db.query(
          `INSERT INTO client_wallets (client_id)
           VALUES ($1)
           ON CONFLICT (client_id) DO NOTHING`,
          [recharge.client_id]
        );

        // Credit balance inside the same transaction.
        await db.query(
          `UPDATE client_wallets
           SET balance = balance + $1,
               updated_at = NOW()
           WHERE client_id = $2`,
          [
            recharge.amount,
            recharge.client_id
          ]
        );

        // The recharge_request_id must have a UNIQUE
        // constraint to prevent duplicate credits.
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
             $1, $2, 'Credit', $3, $4, $5
           )`,
          [
            recharge.client_id,
            recharge.id,
            recharge.amount,
            recharge.payment_reference,
            "Wallet recharge approved after payment verification"
          ]
        );
      }

      const updated = await db.query(
        `UPDATE wallet_recharge_requests
         SET status = $1,
             admin_remarks = $2,
             reviewed_at = NOW()
         WHERE id = $3
         RETURNING *`,
        [
          status,
          remarks || null,
          recharge.id
        ]
      );

      await db.query("COMMIT");

      return res.json({
        success: true,
        message:
          `Recharge request ${status.toLowerCase()} successfully`,
        recharge: updated.rows[0]
      });
    } catch (error) {
      if (db) {
        try {
          await db.query("ROLLBACK");
        } catch (rollbackError) {
          console.error("ROLLBACK ERROR:", rollbackError);
        }
      }

      console.error("RECHARGE REVIEW ERROR:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to review recharge request"
      });
    } finally {
      if (db) db.release();
    }
  }
);

module.exports = router;

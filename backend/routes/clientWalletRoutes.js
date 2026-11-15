
const express = require("express");
const jwt = require("jsonwebtoken");
const pool = require("../config/db");

const router = express.Router();

// =====================================
// CLIENT AUTHENTICATION
// =====================================
async function requireClient(req, res, next) {
  const authorization = req.headers.authorization || "";
  const [scheme, token] = authorization.split(" ");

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

  if (payload.role !== "client") {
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
    console.error("CLIENT AUTH ERROR:", error);

    return res.status(503).json({
      success: false,
      message: "Unable to verify client account"
    });
  }
}

router.use(requireClient);

// =====================================
// GET CLIENT WALLET
// =====================================
router.get("/", async (req, res) => {
  try {
    const clientId = req.client.id;

    await pool.query(
      `INSERT INTO client_wallets (client_id)
       VALUES ($1)
       ON CONFLICT (client_id) DO NOTHING`,
      [clientId]
    );

    const [
      walletResult,
      transactionResult,
      rechargeResult
    ] = await Promise.all([
      pool.query(
        `SELECT
           w.balance,
           COALESCE((
             SELECT SUM(t.amount)
             FROM wallet_transactions t
             WHERE t.client_id = w.client_id
               AND t.type = 'Credit'
           ), 0) AS total_credit,
           COALESCE((
             SELECT SUM(t.amount)
             FROM wallet_transactions t
             WHERE t.client_id = w.client_id
               AND t.type = 'Debit'
           ), 0) AS total_debit
         FROM client_wallets w
         WHERE w.client_id = $1`,
        [clientId]
      ),

      pool.query(
        `SELECT
           id,
           type,
           amount,
           reference,
           description,
           created_at
         FROM wallet_transactions
         WHERE client_id = $1
         ORDER BY created_at DESC, id DESC
         LIMIT 100`,
        [clientId]
      ),

      pool.query(
        `SELECT
           id,
           amount,
           payment_reference,
           remarks,
           status,
           admin_remarks,
           created_at
         FROM wallet_recharge_requests
         WHERE client_id = $1
         ORDER BY created_at DESC, id DESC
         LIMIT 100`,
        [clientId]
      )
    ]);

    return res.json({
      success: true,
      wallet: walletResult.rows[0] || {
        balance: 0,
        total_credit: 0,
        total_debit: 0
      },
      transactions: transactionResult.rows,
      recharges: rechargeResult.rows
    });
  } catch (error) {
    console.error("CLIENT WALLET ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load wallet"
    });
  }
});

// =====================================
// CREATE RECHARGE REQUEST
// =====================================
router.post("/recharge-requests", async (req, res) => {
  try {
    const {
      amount,
      payment_reference,
      remarks
    } = req.body || {};

    const amountText = String(amount ?? "").trim();
    const parsedAmount = Number(amountText);
    const reference = String(
      payment_reference || ""
    ).trim();
    const note = String(remarks || "").trim();

    if (
      !/^\d+(\.\d{1,2})?$/.test(amountText) ||
      !Number.isFinite(parsedAmount) ||
      parsedAmount < 1 ||
      parsedAmount > 10000000
    ) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid recharge amount between ₹1 and ₹1,00,00,000"
      });
    }

    if (
      reference.length < 5 ||
      reference.length > 150
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid payment reference is required"
      });
    }

    if (note.length > 1000) {
      return res.status(400).json({
        success: false,
        message: "Remarks cannot exceed 1000 characters"
      });
    }

    const result = await pool.query(
      `INSERT INTO wallet_recharge_requests (
         client_id,
         amount,
         payment_reference,
         remarks
       )
       VALUES ($1, $2, $3, $4)
       RETURNING
         id,
         amount,
         payment_reference,
         remarks,
         status,
         created_at`,
      [
        req.client.id,
        amountText,
        reference,
        note || null
      ]
    );

    return res.status(201).json({
      success: true,
      message:
        "Recharge request submitted. Payment verification is pending.",
      recharge: result.rows[0]
    });
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Payment reference already submitted"
      });
    }

    console.error("CREATE RECHARGE ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to submit recharge request"
    });
  }
});

module.exports = router;

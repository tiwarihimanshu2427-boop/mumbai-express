
const express = require("express");
const jwt = require("jsonwebtoken");
const pool = require("../config/db");

const router = express.Router();

// CLIENT AUTHENTICATION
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
    console.error("PAYMENT AUTH ERROR:", error);

    return res.status(503).json({
      success: false,
      message: "Unable to verify client account"
    });
  }
}

router.use(requireClient);

// GET PAYMENT HISTORY
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         id,
         payment_id,
         transaction_id,
         reference,
         awb,
         payment_method,
         amount,
         status,
         description,
         created_at
       FROM client_payments
       WHERE client_id = $1
       ORDER BY created_at DESC, id DESC
       LIMIT 500`,
      [req.client.id]
    );

    return res.json({
      success: true,
      payments: result.rows
    });
  } catch (error) {
    console.error("CLIENT PAYMENTS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load payments"
    });
  }
});

// GET SINGLE PAYMENT
router.get("/:id", async (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isSafeInteger(id) || id < 1) {
    return res.status(400).json({
      success: false,
      message: "Invalid payment ID"
    });
  }

  try {
    const result = await pool.query(
      `SELECT
         id,
         payment_id,
         transaction_id,
         reference,
         awb,
         payment_method,
         amount,
         status,
         description,
         created_at
       FROM client_payments
       WHERE id = $1 AND client_id = $2`,
      [id, req.client.id]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: "Payment not found"
      });
    }

    return res.json({
      success: true,
      payment: result.rows[0]
    });
  } catch (error) {
    console.error("PAYMENT DETAILS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load payment details"
    });
  }
});

module.exports = router;

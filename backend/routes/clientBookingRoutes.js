
const express = require("express");
const jwt = require("jsonwebtoken");
const { randomUUID } = require("crypto");
const pool = require("../config/db");

const router = express.Router();

// VERIFY CLIENT LOGIN
async function requireClient(req, res, next) {
  const authorization = req.headers.authorization || "";
  const [scheme, token] = authorization.split(" ");

  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({
      success: false,
      message: "Client login required"
    });
  }

  try {
    const payload = jwt.verify(
      token,
      process.env.JWT_SECRET,
      {
        algorithms: ["HS256"],
        issuer: "mumbai-express",
        audience: "client-portal"
      }
    );

    if (payload.role !== "client") {
      return res.status(403).json({
        success: false,
        message: "Client access only"
      });
    }

    const result = await pool.query(
      `SELECT id, company_name, contact_name,
              email, phone, status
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
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired client session"
    });
  }
}

router.use(requireClient);

// CREATE CLIENT BOOKING
router.post("/bookings", async (req, res) => {
  try {
    const data = req.body;

    const senderName = String(
      data.senderName || req.client.contact_name || ""
    ).trim();

    const senderPhone = String(
      data.senderPhone || req.client.phone || ""
    ).trim();

    const senderAddress = String(
      data.senderAddress || ""
    ).trim();

    const receiverName = String(
      data.receiverName || ""
    ).trim();

    const receiverPhone = String(
      data.receiverPhone || ""
    ).trim();

    const receiverAddress = String(
      data.receiverAddress || ""
    ).trim();

    const receiverCity = String(
      data.receiverCity || ""
    ).trim();

    const receiverState = String(
      data.receiverState || ""
    ).trim();

    const receiverPincode = String(
      data.receiverPincode || ""
    ).trim();

    const senderCity = String(
      data.senderCity || ""
    ).trim();

    const senderState = String(
      data.senderState || ""
    ).trim();

    const senderPincode = String(
      data.senderPincode || ""
    ).trim();

    const weight = Number(data.weight);
    const pieces = Number(data.pieces || 1);

    if (
      !senderName ||
      !senderAddress ||
      !receiverName ||
      !receiverAddress ||
      !receiverCity ||
      !receiverPincode
    ) {
      return res.status(400).json({
        success: false,
        message: "Please fill all required booking details"
      });
    }

    if (
      !Number.isFinite(weight) ||
      weight <= 0 ||
      !Number.isInteger(pieces) ||
      pieces < 1
    ) {
      return res.status(400).json({
        success: false,
        message: "Enter valid package weight and pieces"
      });
    }

    if (
      !/^[0-9]{6}$/.test(receiverPincode) ||
      (senderPincode && !/^[0-9]{6}$/.test(senderPincode))
    ) {
      return res.status(400).json({
        success: false,
        message: "Enter valid 6-digit PIN codes"
      });
    }

    const awb =
      "ME" +
      randomUUID()
        .replace(/-/g, "")
        .slice(0, 20)
        .toUpperCase();

    // Shipping charges are not accepted from the client.
    // Admin can calculate and confirm charges later.
    const shippingCharge = 0;

    const result = await pool.query(
      `INSERT INTO bookings (
        client_id,
        awb,
        customer_name,
        customer_phone,
        pickup_address,
        delivery_address,
        destination_city,
        destination_pincode,
        weight,
        amount,
        status,
        sender_name,
        sender_phone,
        sender_address,
        sender_city,
        sender_state,
        sender_pincode,
        receiver_name,
        receiver_phone,
        receiver_address,
        receiver_city,
        receiver_state,
        receiver_pincode,
        pieces,
        shipping_charge,
        remarks
      )
      VALUES (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,
        $11,$12,$13,$14,$15,$16,$17,$18,
        $19,$20,$21,$22,$23,$24,$25,$26
      )
      RETURNING *`,
      [
        req.client.id,
        awb,
        senderName,
        senderPhone || null,
        senderAddress,
        receiverAddress,
        receiverCity,
        receiverPincode,
        weight,
        shippingCharge,
        "Pending",
        senderName,
        senderPhone || null,
        senderAddress,
        senderCity || null,
        senderState || null,
        senderPincode || null,
        receiverName,
        receiverPhone || null,
        receiverAddress,
        receiverCity,
        receiverState || null,
        receiverPincode,
        pieces,
        shippingCharge,
        String(data.remarks || "").trim() || null
      ]
    );

    return res.status(201).json({
      success: true,
      message: "Booking request created successfully",
      booking: result.rows[0]
    });
  } catch (error) {
    console.error("CLIENT CREATE BOOKING:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create booking"
    });
  }
});

// MY SHIPMENTS
router.get("/bookings", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT *
       FROM bookings
       WHERE client_id = $1
       ORDER BY created_at DESC`,
      [req.client.id]
    );

    return res.json({
      success: true,
      bookings: result.rows
    });
  } catch (error) {
    console.error("CLIENT BOOKINGS:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch shipments"
    });
  }
});

// MY BOOKING DETAILS
router.get("/bookings/:awb", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT *
       FROM bookings
       WHERE awb = $1 AND client_id = $2`,
      [req.params.awb, req.client.id]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: "Shipment not found"
      });
    }

    return res.json({
      success: true,
      booking: result.rows[0]
    });
  } catch (error) {
    console.error("CLIENT BOOKING DETAILS:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch shipment"
    });
  }
});

module.exports = router;

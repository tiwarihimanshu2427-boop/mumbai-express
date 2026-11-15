
const express = require("express");
const jwt = require("jsonwebtoken");
const pool = require("../config/db");

const router = express.Router();

// CLIENT AUTHENTICATION
async function requireClient(req, res, next) {
  const auth = req.headers.authorization || "";
  const [scheme, token] = auth.split(" ");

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
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired client session"
    });
  }
}

router.use(requireClient);

// GET MY PICKUP REQUESTS
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT *
       FROM pickup_requests
       WHERE client_id = $1
       ORDER BY created_at DESC`,
      [req.client.id]
    );

    return res.json({
      success: true,
      pickups: result.rows
    });
  } catch (error) {
    console.error("CLIENT PICKUPS:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load pickup requests"
    });
  }
});

// CREATE PICKUP REQUEST
router.post("/", async (req, res) => {
  try {
    const {
      contact_name,
      contact_phone,
      pickup_address,
      pickup_city,
      pickup_state,
      pickup_pincode,
      pickup_date,
      pickup_time,
      package_count,
      total_weight,
      remarks
    } = req.body;

    const name = String(contact_name || "").trim();
    const phone = String(contact_phone || "").trim();
    const address = String(pickup_address || "").trim();
    const city = String(pickup_city || "").trim();
    const state = String(pickup_state || "").trim();
    const pincode = String(pickup_pincode || "").trim();
    const date = String(pickup_date || "").trim();
    const time = String(pickup_time || "").trim();

    const pieces = Number(package_count);
    const weight = Number(total_weight);

    if (
      !name ||
      !phone ||
      !address ||
      !city ||
      !state ||
      !pincode ||
      !date ||
      !time
    ) {
      return res.status(400).json({
        success: false,
        message: "Please fill all required fields"
      });
    }

    if (
      name.length > 120 ||
      phone.length > 15 ||
      address.length > 2000 ||
      city.length > 120 ||
      state.length > 120 ||
      time.length > 30 ||
      String(remarks || "").length > 2000 ||
      !/^[0-9]{10}$/.test(phone) ||
      !/^[0-9]{6}$/.test(pincode) ||
      !Number.isInteger(pieces) ||
      pieces < 1 ||
      pieces > 10000 ||
      !Number.isFinite(weight) ||
      weight <= 0 ||
      weight > 100000
    ) {
      return res.status(400).json({
        success: false,
        message: "Please enter valid pickup details"
      });
    }

    // Date must be a valid YYYY-MM-DD calendar date.
    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date);
    const parsedDate = new Date(`${date}T00:00:00Z`);

    if (
      !validDate ||
      Number.isNaN(parsedDate.getTime()) ||
      parsedDate.toISOString().slice(0, 10) !== date
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid pickup date"
      });
    }

    // India local calendar date.
    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(new Date());

    const [month, day, year] = today.split("/").length === 3
      ? today.split("/")
      : [];

    const indiaToday = year
      ? `${year}-${month}-${day}`
      : new Date().toLocaleDateString("sv-SE", {
          timeZone: "Asia/Kolkata"
        });

    if (date < indiaToday) {
      return res.status(400).json({
        success: false,
        message: "Pickup date cannot be in the past"
      });
    }

    const result = await pool.query(
      `INSERT INTO pickup_requests (
        client_id,
        contact_name,
        contact_phone,
        pickup_address,
        pickup_city,
        pickup_state,
        pickup_pincode,
        pickup_date,
        pickup_time,
        package_count,
        total_weight,
        remarks
      )
      VALUES (
        $1,$2,$3,$4,$5,$6,
        $7,$8,$9,$10,$11,$12
      )
      RETURNING *`,
      [
        req.client.id,
        name,
        phone,
        address,
        city,
        state,
        pincode,
        date,
        time,
        pieces,
        weight,
        String(remarks || "").trim() || null
      ]
    );

    return res.status(201).json({
      success: true,
      message: "Pickup request submitted successfully",
      pickup: result.rows[0]
    });
  } catch (error) {
    console.error("CREATE PICKUP:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create pickup request"
    });
  }
});

// CANCEL PENDING PICKUP
router.patch("/:id/cancel", async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id < 1) {
      return res.status(400).json({
        success: false,
        message: "Invalid pickup ID"
      });
    }

    const result = await pool.query(
      `UPDATE pickup_requests
       SET status = 'Cancelled',
           updated_at = NOW()
       WHERE id = $1
         AND client_id = $2
         AND status = 'Pending'
       RETURNING *`,
      [id, req.client.id]
    );

    if (!result.rows.length) {
      return res.status(409).json({
        success: false,
        message: "Pending pickup not found or cannot be cancelled"
      });
    }

    return res.json({
      success: true,
      message: "Pickup request cancelled",
      pickup: result.rows[0]
    });
  } catch (error) {
    console.error("CANCEL PICKUP:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to cancel pickup"
    });
  }
});

module.exports = router;


const express = require("express");
const jwt = require("jsonwebtoken");
const pool = require("../config/db");

const router = express.Router();

const profileFields = `
  id,
  company_name,
  contact_name,
  email,
  phone,
  gst_number,
  address,
  city,
  state,
  pincode,
  status
`;

function validId(value) {
  const id = Number(value);

  return (
    /^\d+$/.test(String(value)) &&
    Number.isSafeInteger(id) &&
    id > 0
  );
}

function cleanText(value) {
  return typeof value === "string"
    ? value.trim()
    : "";
}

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

  if (
    payload.role !== "client" ||
    !validId(payload.sub)
  ) {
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
    console.error("CLIENT PROFILE AUTH ERROR:", error);

    return res.status(503).json({
      success: false,
      message: "Unable to verify client account"
    });
  }
}

router.use(requireClient);

// =====================================
// GET CLIENT PROFILE
// GET /api/client/profile
// =====================================

router.get("/", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT ${profileFields}
       FROM client_accounts
       WHERE id = $1`,
      [req.client.id]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: "Client profile not found"
      });
    }

    return res.json({
      success: true,
      profile: result.rows[0]
    });
  } catch (error) {
    console.error("GET CLIENT PROFILE ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load profile"
    });
  }
});

// =====================================
// UPDATE CLIENT PROFILE
// PATCH /api/client/profile
// =====================================

router.patch("/", async (req, res) => {
  const companyName = cleanText(req.body?.company_name);
  const contactName = cleanText(req.body?.contact_name);
  const mobile = cleanText(req.body?.phone);
  const gst = cleanText(req.body?.gst_number).toUpperCase();
  const fullAddress = cleanText(req.body?.address);
  const cityName = cleanText(req.body?.city);
  const stateName = cleanText(req.body?.state);
  const postalCode = cleanText(req.body?.pincode);

  if (
    companyName.length < 2 ||
    companyName.length > 200 ||
    contactName.length < 2 ||
    contactName.length > 150
  ) {
    return res.status(400).json({
      success: false,
      message: "Enter valid company and contact names"
    });
  }

  if (!/^[6-9]\d{9}$/.test(mobile)) {
    return res.status(400).json({
      success: false,
      message: "Enter a valid 10-digit Indian mobile number"
    });
  }

  if (
    gst &&
    !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gst)
  ) {
    return res.status(400).json({
      success: false,
      message: "Enter a valid GSTIN"
    });
  }

  if (
    fullAddress.length > 1000 ||
    cityName.length > 100 ||
    stateName.length > 100
  ) {
    return res.status(400).json({
      success: false,
      message: "Profile address fields are too long"
    });
  }

  if (
    postalCode &&
    !/^[1-9]\d{5}$/.test(postalCode)
  ) {
    return res.status(400).json({
      success: false,
      message: "Enter a valid 6-digit PIN code"
    });
  }

  try {
    const result = await pool.query(
      `UPDATE client_accounts
       SET
         company_name = $1,
         contact_name = $2,
         phone = $3,
         gst_number = $4,
         address = $5,
         city = $6,
         state = $7,
         pincode = $8
       WHERE id = $9
         AND status = 'active'
       RETURNING ${profileFields}`,
      [
        companyName,
        contactName,
        mobile,
        gst || null,
        fullAddress || null,
        cityName || null,
        stateName || null,
        postalCode || null,
        req.client.id
      ]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: "Active client profile not found"
      });
    }

    return res.json({
      success: true,
      message: "Company profile updated successfully",
      profile: result.rows[0]
    });
  } catch (error) {
    console.error("UPDATE CLIENT PROFILE ERROR:", error);

    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "This phone number or GSTIN is already registered"
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to update profile"
    });
  }
});

module.exports = router;

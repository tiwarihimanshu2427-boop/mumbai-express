
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { rateLimit } = require("express-rate-limit");

const pool = require("../config/db");

const router = express.Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many attempts. Try again later."
  }
});

function publicClient(client) {
  return {
    id: client.id,
    company_name: client.company_name,
    contact_name: client.contact_name,
    email: client.email,
    phone: client.phone,
    status: client.status,
    created_at: client.created_at
  };
}

// CLIENT SELF REGISTRATION
router.post("/register", loginLimiter, async (req, res) => {
  try {
    const company_name = String(req.body.company_name || "").trim();
    const contact_name = String(req.body.contact_name || "").trim();
    const email = String(req.body.email || "").trim().toLowerCase();
    const phone = String(req.body.phone || "").trim();
    const password = String(req.body.password || "");

    if (
      company_name.length < 2 ||
      company_name.length > 160 ||
      contact_name.length < 2 ||
      contact_name.length > 120 ||
      email.length > 255 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      (phone && !/^\+?[0-9]{10,15}$/.test(phone)) ||
      password.length < 12 ||
      password.length > 128
    ) {
      return res.status(400).json({
        success: false,
        message: "Enter valid details and a password of at least 12 characters"
      });
    }

    const password_hash = await bcrypt.hash(password, 12);

    const result = await pool.query(
      `INSERT INTO client_accounts
        (company_name, contact_name, email, phone,
         password_hash, status, created_by)
       VALUES ($1, $2, $3, $4, $5, 'pending', 'self')
       RETURNING id, company_name, contact_name,
                 email, phone, status, created_at`,
      [company_name, contact_name, email, phone, password_hash]
    );

    return res.status(201).json({
      success: true,
      message: "Registration successful. Awaiting admin approval.",
      client: publicClient(result.rows[0])
    });
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "This email is already registered"
      });
    }

    console.error("CLIENT REGISTER ERROR:", error);
    return res.status(500).json({
      success: false,
      message: "Registration failed"
    });
  }
});

// CLIENT LOGIN
router.post("/login", loginLimiter, async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required"
      });
    }

    const result = await pool.query(
      "SELECT * FROM client_accounts WHERE LOWER(email) = $1 LIMIT 1",
      [email]
    );

    const client = result.rows[0];

    if (!client) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password"
      });
    }

    const valid = await bcrypt.compare(
      password,
      client.password_hash
    );

    if (!valid) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password"
      });
    }

    if (client.status !== "active") {
      return res.status(403).json({
        success: false,
        message:
          client.status === "pending"
            ? "Account awaiting admin approval"
            : "Account suspended"
      });
    }

    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is missing");
    }

    const token = jwt.sign(
      { role: "client" },
      process.env.JWT_SECRET,
      {
        subject: String(client.id),
        issuer: "mumbai-express",
        audience: "client-portal",
        algorithm: "HS256",
        expiresIn: "8h"
      }
    );

    return res.json({
      success: true,
      token,
      client: publicClient(client)
    });
  } catch (error) {
    console.error("CLIENT LOGIN ERROR:", error);
    return res.status(500).json({
      success: false,
      message: "Login failed"
    });
  }
});

// CLIENT PROFILE
router.get("/me", async (req, res) => {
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
      `SELECT id, company_name, contact_name,
              email, phone, status, created_at
       FROM client_accounts WHERE id = $1`,
      [payload.sub]
    );

    const client = result.rows[0];

    if (!client || client.status !== "active") {
      return res.status(403).json({
        success: false,
        message: "Client account is not active"
      });
    }

    return res.json({
      success: true,
      client: publicClient(client)
    });
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired client session"
    });
  }
});

module.exports = router;

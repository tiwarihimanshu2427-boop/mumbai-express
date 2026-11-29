
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const pool = require("../config/db");

// ========================================
// ADMIN LOGIN
// ========================================

exports.login = async (req, res) => {
  try {
    const email = String(req.body.email || "")
      .trim()
      .toLowerCase();

    const password = String(req.body.password || "");

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required."
      });
    }

    const result = await pool.query(
      `SELECT
        u.id,
        u.name,
        u.email,
        u.password_hash,
        u.role,
        u.status,
        u.staff_id,
        s.role AS staff_role,
        s.status AS staff_status,
        s.branch_id
       FROM auth_users u
       LEFT JOIN admin_staff s
         ON s.id = u.staff_id
       WHERE LOWER(u.email) = $1`,
      [email]
    );

    const user = result.rows[0];

    const validPassword = user
      ? await bcrypt.compare(
          password,
          user.password_hash
        )
      : false;

    if (
      !user ||
      !validPassword ||
      user.status !== "Active" ||
      (user.staff_id &&
        user.staff_status !== "Active")
    ) {
      return res.status(401).json({
        success: false,
        message: "Invalid credentials or inactive account."
      });
    }

    if (!process.env.JWT_SECRET) {
      throw new Error(
        "JWT_SECRET is not configured"
      );
    }

    const role = user.staff_id
      ? user.staff_role
      : user.role;

    // ADMIN PORTAL JWT TOKEN

    const token = jwt.sign(
      {
        role: "admin"
      },
      process.env.JWT_SECRET,
      {
        subject: String(user.id),
        expiresIn: "8h",
        algorithm: "HS256",
        issuer: "mumbai-express",
        audience: "admin-portal"
      }
    );

    return res.json({
      success: true,
      message: "Login successful.",
      token,

      user: {
        id: String(user.id),
        name: user.name,
        email: user.email,
        role,

        staffId: user.staff_id
          ? String(user.staff_id)
          : null,

        branchId: user.branch_id
          ? String(user.branch_id)
          : null
      }
    });

  } catch (error) {
    console.error(
      "LOGIN ERROR:",
      error.message
    );

    return res.status(500).json({
      success: false,
      message: "Unable to login."
    });
  }
};

// ========================================
// GET LOGGED-IN USER
// ========================================

exports.me = (req, res) => {
  return res.json({
    success: true,
    user: req.user
  });
};

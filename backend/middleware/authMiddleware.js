
const jwt = require("jsonwebtoken");
const pool = require("../config/db");

// ========================================
// MUMBAI EXPRESS
// ADMIN PORTAL AUTHENTICATION
// ========================================

async function authMiddleware(req, res, next) {
  try {
    const header =
      req.headers.authorization || "";

    // VERIFY AUTHORIZATION HEADER

    if (!header.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Please login first."
      });
    }

    const token = header.slice(7).trim();

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Authentication token required."
      });
    }

    // VERIFY JWT SECRET

    if (!process.env.JWT_SECRET) {
      throw new Error(
        "JWT_SECRET is not configured"
      );
    }

    // VERIFY ADMIN PORTAL TOKEN

    const payload = jwt.verify(
      token,
      process.env.JWT_SECRET,
      {
        algorithms: ["HS256"],
        issuer: "mumbai-express",
        audience: "admin-portal"
      }
    );

    // BLOCK CLIENT PORTAL TOKENS

    if (payload.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Admin portal access required."
      });
    }

    if (!payload.sub) {
      return res.status(401).json({
        success: false,
        message: "Invalid authentication token."
      });
    }

    // FETCH AUTHENTICATED USER

    const result = await pool.query(
      `SELECT
        u.id,
        u.name,
        u.email,
        u.role,
        u.status,
        u.staff_id,
        s.role AS staff_role,
        s.status AS staff_status,
        s.branch_id
       FROM auth_users u
       LEFT JOIN admin_staff s
         ON s.id = u.staff_id
       WHERE u.id = $1`,
      [payload.sub]
    );

    const user = result.rows[0];

    // VERIFY ACCOUNT STATUS

    if (
      !user ||
      user.status !== "Active" ||
      (
        user.staff_id &&
        user.staff_status !== "Active"
      )
    ) {
      return res.status(401).json({
        success: false,
        message: "Account inactive or unavailable."
      });
    }

    // ATTACH AUTHENTICATED USER

    req.user = {
      id: String(user.id),
      name: user.name,
      email: user.email,

      role: user.staff_id
        ? user.staff_role
        : user.role,

      staffId: user.staff_id
        ? String(user.staff_id)
        : null,

      branchId: user.branch_id
        ? String(user.branch_id)
        : null
    };

    return next();

  } catch (error) {

    if (
      error.name === "TokenExpiredError" ||
      error.name === "JsonWebTokenError" ||
      error.name === "NotBeforeError"
    ) {
      return res.status(401).json({
        success: false,
        message: "Session expired or invalid. Please login again."
      });
    }

    console.error(
      "AUTH MIDDLEWARE ERROR:",
      error.message
    );

    return res.status(500).json({
      success: false,
      message: "Authentication failed."
    });
  }
}

module.exports = authMiddleware;

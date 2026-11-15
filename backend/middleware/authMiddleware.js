
const jwt = require("jsonwebtoken");
const pool = require("../config/db");

async function authMiddleware(req, res, next) {
  try {
    const header = req.headers.authorization || "";

    if (!header.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Please login first."
      });
    }

    const token = header.slice(7).trim();

    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is not configured");
    }

    const payload = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ["HS256"]
    });

    const result = await pool.query(
      `SELECT u.id, u.name, u.email, u.role, u.status,
              u.staff_id, s.role AS staff_role,
              s.status AS staff_status, s.branch_id
       FROM auth_users u
       LEFT JOIN admin_staff s ON s.id = u.staff_id
       WHERE u.id = $1`,
      [payload.sub]
    );

    const user = result.rows[0];

    if (
      !user ||
      user.status !== "Active" ||
      (user.staff_id && user.staff_status !== "Active")
    ) {
      return res.status(401).json({
        success: false,
        message: "Account inactive or unavailable."
      });
    }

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

    next();
  } catch (error) {
    if (
      error.name === "TokenExpiredError" ||
      error.name === "JsonWebTokenError"
    ) {
      return res.status(401).json({
        success: false,
        message: "Session expired. Please login again."
      });
    }

    console.error("AUTH MIDDLEWARE ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Authentication failed."
    });
  }
}

module.exports = authMiddleware;

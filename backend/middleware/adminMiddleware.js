
const authMiddleware = require("./authMiddleware");

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required."
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission."
      });
    }

    next();
  };
}

const requireAdmin = [
  authMiddleware,
  requireRole("Administrator")
];

module.exports = {
  requireRole,
  requireAdmin
};

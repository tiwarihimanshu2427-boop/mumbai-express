
const express = require("express");
const rateLimit = require("express-rate-limit");

const router = express.Router();
const authController = require("../controllers/authController");
const authMiddleware = require("../middleware/authMiddleware");

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many login attempts. Try again later."
  }
});

router.post("/login", loginLimiter, authController.login);
router.get("/me", authMiddleware, authController.me);

module.exports = router;

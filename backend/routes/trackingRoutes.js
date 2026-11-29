
const express = require("express");
const router = express.Router();

const {
  trackShipment,
  getTrackingEvents,
  addTrackingEvent
} = require("../controllers/trackingController");

const {
  requireAdmin
} = require("../middleware/adminMiddleware");

// ========================================
// PUBLIC TRACKING
// ========================================

// Customer AWB se shipment track kar sakta hai.
router.get("/:awb", trackShipment);

// Customer tracking timeline dekh sakta hai.
router.get("/:awb/events", getTrackingEvents);

// ========================================
// ADMIN TRACKING UPDATE
// ========================================

// Sirf authenticated admin tracking event add kare.
router.post(
  "/:awb/events",
  requireAdmin,
  addTrackingEvent
);

module.exports = router;

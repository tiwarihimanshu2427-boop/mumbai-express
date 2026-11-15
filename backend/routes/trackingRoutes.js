
const express = require("express");
const router = express.Router();

const {
  trackShipment,
  getTrackingEvents,
  addTrackingEvent
} = require("../controllers/trackingController");

router.get("/:awb/events", getTrackingEvents);
router.post("/:awb/events", addTrackingEvent);
router.get("/:awb", trackShipment);

module.exports = router;

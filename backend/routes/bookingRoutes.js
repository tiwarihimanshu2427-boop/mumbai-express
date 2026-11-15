
const express = require("express");
const router = express.Router();

const {
  createBooking,
  getBookings,
  getBookingByAwb,
  updateBookingStatus,
  deleteBooking,
  getBookingTracking
} = require("../controllers/bookingController");

router.get("/", getBookings);

router.post("/", createBooking);

router.patch("/:id/status", updateBookingStatus);

router.delete("/:id", deleteBooking);

// Tracking history
router.get("/:awb/tracking", getBookingTracking);

// Booking details
router.get("/:awb", getBookingByAwb);

module.exports = router;

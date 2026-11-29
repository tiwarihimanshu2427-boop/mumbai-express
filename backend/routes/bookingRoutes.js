
const express = require("express");

const router = express.Router();

const {
  requireAdmin
} = require("../middleware/adminMiddleware");

const {
  createBooking,
  getBookings,
  getBookingByAwb,
  updateBooking,
  updateBookingStatus,
  getBookingTracking,
  deleteBooking
} = require("../controllers/bookingController");

// ========================================
// MUMBAI EXPRESS
// PROTECTED ADMIN BOOKING ROUTES
// ========================================

// Protect all booking routes

router.use(requireAdmin);

// ========================================
// GET ALL BOOKINGS
// ========================================

router.get(
  "/",
  getBookings
);

// ========================================
// CREATE NEW BOOKING
// ========================================

router.post(
  "/",
  createBooking
);

// ========================================
// EDIT BOOKING
// ========================================

router.put(
  "/:id",
  updateBooking
);

// ========================================
// UPDATE BOOKING STATUS
// ========================================

router.patch(
  "/:id/status",
  updateBookingStatus
);

// ========================================
// DELETE BOOKING
// ========================================

router.delete(
  "/:id",
  deleteBooking
);

// ========================================
// GET TRACKING HISTORY
// ========================================

router.get(
  "/:awb/tracking",
  getBookingTracking
);

// ========================================
// GET BOOKING DETAILS
// ========================================

router.get(
  "/:awb",
  getBookingByAwb
);

module.exports = router;

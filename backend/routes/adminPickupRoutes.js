
const express = require("express");
const pool = require("../config/db");

const router = express.Router();

// Admin authentication is applied in app.js.

// GET ALL PICKUP REQUESTS
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         p.*,
         c.company_name,
         c.email AS client_email
       FROM pickup_requests p
       JOIN client_accounts c ON c.id = p.client_id
       ORDER BY p.created_at DESC`
    );

    return res.json({
      success: true,
      pickups: result.rows
    });
  } catch (error) {
    console.error("ADMIN PICKUPS:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load pickup requests"
    });
  }
});

// UPDATE PICKUP STATUS
router.patch("/:id/status", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const status = String(req.body.status || "").trim();
    const remarks = String(req.body.admin_remarks || "").trim();

    if (!Number.isSafeInteger(id) || id < 1) {
      return res.status(400).json({
        success: false,
        message: "Invalid pickup ID"
      });
    }

    const allowed = [
      "Approved",
      "Rejected",
      "Picked Up"
    ];

    if (!allowed.includes(status) || remarks.length > 2000) {
      return res.status(400).json({
        success: false,
        message: "Invalid pickup status or remarks"
      });
    }

    // Only allow defined status transitions.
    const previousStatus =
      status === "Picked Up" ? "Approved" : "Pending";

    const result = await pool.query(
      `UPDATE pickup_requests
       SET status = $1,
           admin_remarks = $2,
           updated_at = NOW()
       WHERE id = $3
         AND status = $4
       RETURNING *`,
      [
        status,
        remarks || null,
        id,
        previousStatus
      ]
    );

    if (!result.rows.length) {
      return res.status(409).json({
        success: false,
        message: "Pickup not found or status transition not allowed"
      });
    }

    return res.json({
      success: true,
      message: "Pickup status updated",
      pickup: result.rows[0]
    });
  } catch (error) {
    console.error("UPDATE PICKUP:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update pickup status"
    });
  }
});

module.exports = router;

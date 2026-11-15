
const express = require("express");
const pool = require("../config/db");
const { requireAdmin } = require("../middleware/adminMiddleware");

const router = express.Router();

// ========================================
// ADMIN AUTHENTICATION
// ========================================
// Existing Mumbai Express authentication
// verifies JWT, active user and Administrator role.

router.use(...requireAdmin);

// ========================================
// GET ADMIN NOTIFICATIONS
// GET /api/administration/notifications
// ========================================

router.get("/", async (req, res) => {
  try {
    const [notificationsResult, countResult] =
      await Promise.all([
        pool.query(
          `SELECT
             id,
             title,
             message,
             notification_type,
             reference_id,
             is_read,
             created_at
           FROM portal_notifications
           WHERE recipient_role = 'admin'
           ORDER BY created_at DESC, id DESC
           LIMIT 100`
        ),

        pool.query(
          `SELECT COUNT(*)::int AS unread
           FROM portal_notifications
           WHERE recipient_role = 'admin'
             AND is_read = FALSE`
        )
      ]);

    return res.status(200).json({
      success: true,
      notifications: notificationsResult.rows,
      unread: countResult.rows[0]?.unread || 0
    });

  } catch (error) {
    console.error(
      "ADMIN NOTIFICATIONS ERROR:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Unable to load admin notifications"
    });
  }
});

// ========================================
// MARK ALL NOTIFICATIONS AS READ
// PATCH /api/administration/notifications/read-all
// ========================================

router.patch("/read-all", async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE portal_notifications
       SET is_read = TRUE
       WHERE recipient_role = 'admin'
         AND is_read = FALSE`
    );

    return res.status(200).json({
      success: true,
      message: "All notifications marked as read",
      updated: result.rowCount
    });

  } catch (error) {
    console.error(
      "ADMIN MARK ALL NOTIFICATIONS ERROR:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Unable to update notifications"
    });
  }
});

// ========================================
// MARK SINGLE NOTIFICATION AS READ
// PATCH /api/administration/notifications/:id/read
// ========================================

router.patch("/:id/read", async (req, res) => {
  const { id } = req.params;

  if (!/^[1-9]\d*$/.test(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid notification ID"
    });
  }

  try {
    const result = await pool.query(
      `UPDATE portal_notifications
       SET is_read = TRUE
       WHERE id = $1
         AND recipient_role = 'admin'
       RETURNING
         id,
         title,
         message,
         notification_type,
         reference_id,
         is_read,
         created_at`,
      [id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Notification not found"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Notification marked as read",
      notification: result.rows[0]
    });

  } catch (error) {
    console.error(
      "ADMIN MARK NOTIFICATION ERROR:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Unable to update notification"
    });
  }
});

// ========================================
// EXPORT ROUTER
// ========================================

module.exports = router;


const express = require("express");
const cors = require("cors");
const helmet = require("helmet");

const pool = require("./config/db");

// ========================================
// ADMIN AUTHENTICATION
// ========================================

const {
  requireAdmin
} = require("./middleware/adminMiddleware");

// ========================================
// CLIENT ROUTES
// ========================================

const clientRoutes = require("./routes/clientRoutes");

const clientBookingRoutes = require("./routes/clientBookingRoutes");

const clientPickupRoutes = require("./routes/clientPickupRoutes");

const clientInvoiceRoutes = require("./routes/clientInvoiceRoutes");

const clientWalletRoutes = require("./routes/clientWalletRoutes");

const clientPaymentRoutes = require("./routes/clientPaymentRoutes");

const clientNotificationRoutes = require("./routes/clientNotificationRoutes");

const clientSupportRoutes = require("./routes/clientSupportRoutes");

const clientSettingsRoutes = require("./routes/clientSettingsRoutes");

const clientProfileRoutes = require("./routes/clientProfileRoutes");

// ========================================
// ADMIN CLIENT ROUTES
// ========================================

const adminClientRoutes = require("./routes/adminClientRoutes");

const adminPickupRoutes = require("./routes/adminPickupRoutes");

const adminWalletRoutes = require("./routes/adminWalletRoutes");

const adminNotificationRoutes = require("./routes/adminNotificationRoutes");

const adminSupportTicketRoutes = require("./routes/adminSupportTicketRoutes");

// ========================================
// GENERAL ROUTES
// ========================================

const bookingRoutes = require("./routes/bookingRoutes");

const trackingRoutes = require("./routes/trackingRoutes");

const podRoutes = require("./routes/podRoutes");

const expenseRoutes = require("./routes/expenseRoutes");

const quotationRoutes = require("./routes/quotationRoutes");

const accountRoutes = require("./routes/accountRoutes");

const supportRoutes = require("./routes/supportRoutes");

const adminRoutes = require("./routes/adminRoutes");

const authRoutes = require("./routes/authRoutes");

// ========================================
// EXPRESS APPLICATION
// ========================================

const app = express();
app.set("trust proxy", 1);
// ========================================
// SECURITY
// ========================================

app.disable("x-powered-by");

app.use(helmet());

// ========================================
// CORS CONFIGURATION
// ========================================

app.use(
  cors({
    origin:
      process.env.FRONTEND_URL ||
      "http://localhost:5173",

    methods: [
      "GET",
      "POST",
      "PUT",
      "PATCH",
      "DELETE"
    ],

    allowedHeaders: [
      "Content-Type",
      "Authorization"
    ]
  })
);

// ========================================
// BODY PARSER
// ========================================

app.use(
  express.json({
    limit: "1mb"
  })
);

app.use(
  express.urlencoded({
    extended: true
  })
);

// ========================================
// HEALTH CHECK
// GET /api/health
// ========================================

app.get("/api/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");

    return res.status(200).json({
      success: true,
      message: "Mumbai Express Backend Running",
      database: "connected"
    });

  } catch (error) {
    console.error(
      "HEALTH CHECK ERROR:",
      error.message
    );

    return res.status(503).json({
      success: false,
      message: "Database connection failed"
    });
  }
});

// ========================================
// GENERAL BOOKINGS
// ========================================

app.use(
  "/api/bookings",
  bookingRoutes
);

// ========================================
// LOGISTICS ROUTES
// ========================================

app.use(
  "/api/tracking",
  trackingRoutes
);

app.use(
  "/api/pods",
  podRoutes
);

app.use(
  "/api/expenses",
  expenseRoutes
);

app.use(
  "/api/quotations",
  quotationRoutes
);

app.use(
  "/api/accounts",
  accountRoutes
);

app.use(
  "/api/support",
  supportRoutes
);

// ========================================
// ADMIN AUTHENTICATION
// ========================================

app.use(
  "/api/auth",
  authRoutes
);

// ========================================
// PUBLIC CLIENT AUTHENTICATION
// ========================================
//
// IMPORTANT FIX:
//
// Client login and registration must
// be registered BEFORE any protected
// /api/client router.
//
// Otherwise requireClient middleware
// can block /api/client/login.
//
// Available endpoints:
//
// POST /api/client/login
// POST /api/client/register
// GET  /api/client/me
//
// /me remains JWT-protected inside
// clientRoutes.js.
//
// ========================================

app.use(
  "/api/client",
  clientRoutes
);

// ========================================
// CLIENT PROFILE
// ========================================
//
// GET   /api/client/profile
// PATCH /api/client/profile
//
// ========================================

app.use(
  "/api/client/profile",
  clientProfileRoutes
);

// ========================================
// CLIENT NOTIFICATIONS
// ========================================
//
// GET   /api/client/notifications
// PATCH /api/client/notifications/read-all
// PATCH /api/client/notifications/:id/read
//
// ========================================

app.use(
  "/api/client/notifications",
  clientNotificationRoutes
);

// ========================================
// CLIENT SUPPORT
// ========================================

app.use(
  "/api/client/support",
  clientSupportRoutes
);

// ========================================
// CLIENT PICKUPS
// ========================================

app.use(
  "/api/client/pickups",
  clientPickupRoutes
);

// ========================================
// CLIENT INVOICES
// ========================================

app.use(
  "/api/client/invoices",
  clientInvoiceRoutes
);

// ========================================
// CLIENT WALLET
// ========================================

app.use(
  "/api/client/wallet",
  clientWalletRoutes
);

// ========================================
// CLIENT PAYMENTS
// ========================================

app.use(
  "/api/client/payments",
  clientPaymentRoutes
);

// ========================================
// CLIENT SETTINGS
// ========================================
//
// Existing settings endpoints are
// defined inside clientSettingsRoutes.js.
//
// This router is mounted AFTER public
// login/register routes.
//
// ========================================

app.use(
  "/api/client",
  clientSettingsRoutes
);

// ========================================
// CLIENT BOOKINGS
// ========================================
//
// Booking endpoints remain protected
// by requireClient inside the router.
//
// IMPORTANT:
// Keep this router after clientRoutes.
//
// ========================================

app.use(
  "/api/client",
  clientBookingRoutes
);

// ========================================
// ADMIN CLIENT MANAGEMENT
// ========================================

app.use(
  "/api/administration/clients",
  requireAdmin,
  adminClientRoutes
);

// ========================================
// ADMIN PICKUPS
// ========================================

app.use(
  "/api/administration/pickups",
  requireAdmin,
  adminPickupRoutes
);

// ========================================
// ADMIN WALLET
// ========================================

app.use(
  "/api/administration/wallet",
  requireAdmin,
  adminWalletRoutes
);

// ========================================
// ADMIN NOTIFICATIONS
// ========================================
//
// Use existing admin authentication
// middleware to protect notifications.
//
// ========================================

app.use(
  "/api/administration/notifications",
  requireAdmin,
  adminNotificationRoutes
);

// ========================================
// ADMIN SUPPORT TICKETS
// ========================================

app.use(
  "/api/administration/support-tickets",
  requireAdmin,
  adminSupportTicketRoutes
);

// ========================================
// GENERAL ADMINISTRATION
// ========================================

app.use(
  "/api/administration",
  adminRoutes
);

// ========================================
// API 404 HANDLER
// ========================================

app.use("/api", (req, res) => {
  return res.status(404).json({
    success: false,
    message: "API route not found"
  });
});

// ========================================
// GLOBAL ERROR HANDLER
// ========================================

app.use((err, req, res, next) => {
  console.error(
    "MUMBAI EXPRESS SERVER ERROR:",
    err
  );

  return res.status(500).json({
    success: false,
    message: "Internal server error"
  });
});

// ========================================
// EXPORT APPLICATION
// ========================================

module.exports = app;

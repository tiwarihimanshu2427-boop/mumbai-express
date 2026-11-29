
const express = require("express");
const router = express.Router();

const controller = require("../controllers/adminController");

const {
  getDashboard
} = require("../controllers/dashboardController");

const {
  requireAdmin
} = require("../middleware/adminMiddleware");

// ADMIN DASHBOARD

router.get(
  "/dashboard",
  requireAdmin,
  getDashboard
);

// ADMINISTRATION

router.get(
  "/",
  controller.getAdministration
);

// BRANCH MANAGEMENT

router.post(
  "/branches",
  controller.createBranch
);

router.put(
  "/branches/:id",
  controller.updateBranch
);

router.patch(
  "/branches/:id",
  controller.updateBranch
);

router.delete(
  "/branches/:id",
  controller.deleteBranch
);

// STAFF MANAGEMENT

router.post(
  "/staff",
  controller.createStaff
);

router.put(
  "/staff/:id",
  controller.updateStaff
);

router.patch(
  "/staff/:id",
  controller.updateStaff
);

router.delete(
  "/staff/:id",
  controller.deleteStaff
);

// COMPANY SETTINGS

router.put(
  "/company",
  controller.saveCompanySettings
);

module.exports = router;

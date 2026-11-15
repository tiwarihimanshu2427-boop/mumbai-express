
const express = require("express");
const router = express.Router();

const controller = require("../controllers/adminController");

router.get("/", controller.getAdministration);

router.post("/branches", controller.createBranch);
router.put("/branches/:id", controller.updateBranch);
router.patch("/branches/:id", controller.updateBranch);
router.delete("/branches/:id", controller.deleteBranch);

router.post("/staff", controller.createStaff);
router.put("/staff/:id", controller.updateStaff);
router.patch("/staff/:id", controller.updateStaff);
router.delete("/staff/:id", controller.deleteStaff);

router.put("/company", controller.saveCompanySettings);

module.exports = router;

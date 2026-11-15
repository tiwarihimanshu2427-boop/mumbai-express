
const express = require("express");
const router = express.Router();

const {
  getAccounts,
  createAccount,
  updateAccount,
  deleteAccount,
  addTransaction,
  deleteTransaction
} = require("../controllers/accountController");

router.get("/", getAccounts);
router.post("/", createAccount);
router.put("/:id", updateAccount);
router.delete("/:id", deleteAccount);

router.post("/:accountId/transactions", addTransaction);

router.delete(
  "/:accountId/transactions/:transactionId",
  deleteTransaction
);

module.exports = router;


const express = require("express");
const router = express.Router();

const {
  getTickets,
  createTicket,
  updateTicket,
  deleteTicket,
  addTicketReply
} = require("../controllers/supportController");

router.get("/", getTickets);
router.post("/", createTicket);
router.put("/:id", updateTicket);
router.patch("/:id", updateTicket);
router.delete("/:id", deleteTicket);
router.post("/:id/replies", addTicketReply);

module.exports = router;

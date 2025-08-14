// CommonJS routes for purchase-backend
const express = require("express");
const {
  ping,
  seedMock,
  listOrders,
  getOrder,
  createOrder,
  updateOrder,
  patchOrder,
  deleteOrder,
} = require("../controllers/purchaseController");

const router = express.Router();

// health/ping for /purchase/
router.get("/", ping);

// mock seeding (idempotent)
router.post("/mock/seed", seedMock);

// CRUD
router.get("/orders", listOrders);        // list all
router.get("/orders/:id", getOrder);      // get one
router.post("/orders", createOrder);      // create
router.put("/orders/:id", updateOrder);   // full update
router.patch("/orders/:id", patchOrder);  // partial update
router.delete("/orders/:id", deleteOrder);// delete

module.exports = router;

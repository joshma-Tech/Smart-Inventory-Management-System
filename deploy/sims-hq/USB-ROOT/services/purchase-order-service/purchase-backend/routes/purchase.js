// routes/purchase.js
const express = require("express");
const { seedMock, listOrders, createOrder } = require("../controllers/purchaseController");

const router = express.Router();

router.post("/mock/seed", seedMock);
router.get("/orders", listOrders);
router.post("/orders", createOrder);

module.exports = router;

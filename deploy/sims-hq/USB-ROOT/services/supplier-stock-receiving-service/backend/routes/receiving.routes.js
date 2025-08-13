import { Router } from "express";
import { createReceive } from "../controllers/receiving.controller.js";
const r = Router();

r.post("/receive-stock", createReceive);

export default r;

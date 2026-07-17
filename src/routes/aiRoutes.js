import express from "express";
import authMiddleware from "../middlewares/authMiddleware.js";
import { issueTriage, maintenanceSummary, assetHealthAnalysis, assetChat } from "../controllers/aiController.js";

const aiRoutes = express.Router();

// Public: this runs during the QR-scan issue report flow, before any login.
aiRoutes.post("/triage", issueTriage);

aiRoutes.post(
  "/maintenance-summary",
  authMiddleware,
  maintenanceSummary
);

aiRoutes.get("/asset-health/:assetId", authMiddleware, assetHealthAnalysis);
aiRoutes.post("/asset-chat/:assetId", authMiddleware, assetChat);

export default aiRoutes;
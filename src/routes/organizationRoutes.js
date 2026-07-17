import express from "express";
import authMiddleware from "../middlewares/authMiddleware.js";
import { role } from "../middlewares/roleMiddleware.js";
import {
  getOrganizations,
  getOrganizationById,
  createOrganization,
  suspendOrganization,
  activateOrganization,
  deleteOrganization,
} from "../controllers/organizationController.js";

const organizationRoutes = express.Router();

organizationRoutes.use(authMiddleware, role("super_admin"));

organizationRoutes.get("/", getOrganizations);
organizationRoutes.post("/", createOrganization);
organizationRoutes.get("/:id", getOrganizationById);
organizationRoutes.patch("/:id/suspend", suspendOrganization);
organizationRoutes.patch("/:id/activate", activateOrganization);
organizationRoutes.delete("/:id", deleteOrganization);

export default organizationRoutes;

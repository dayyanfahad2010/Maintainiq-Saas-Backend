import express from "express"
import authMiddleware from "../middlewares/authMiddleware.js";
import { forgotPassword, login, logout, profile, resetPassword, signUp, bootstrapSuperAdmin } from "../controllers/authController.js";

const authRoutes = express.Router();
authRoutes.post("/login",login);
authRoutes.post("/signup",signUp);
authRoutes.post("/bootstrap-super-admin",bootstrapSuperAdmin);
authRoutes.post("/forgot-password",forgotPassword);
authRoutes.post("/reset-password",resetPassword);
authRoutes.post("/logout",logout);
// Was previously unprotected, which meant req.user was always undefined
// here and every profile fetch silently came back empty.
authRoutes.get("/profile",authMiddleware,profile);

export default authRoutes;

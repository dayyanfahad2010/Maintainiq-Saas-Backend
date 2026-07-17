import express from "express";
import authMiddleware from "../middlewares/authMiddleware.js";
import {
  getMyNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
} from "../controllers/notificationController.js";

const notificationRoutes = express.Router();

notificationRoutes.get("/", authMiddleware, getMyNotifications);
notificationRoutes.get("/unread-count", authMiddleware, getUnreadCount);
notificationRoutes.patch("/read-all", authMiddleware, markAllAsRead);
notificationRoutes.patch("/:id/read", authMiddleware, markAsRead);

export default notificationRoutes;

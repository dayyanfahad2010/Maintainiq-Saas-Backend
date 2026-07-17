import { Notification } from "../models/Notification.js";
import successRes from "../responseHandler/successResponse.js";

// GET /api/notifications — most recent first, capped at 50 for the bell
// dropdown. Any logged-in staff user (admin or technician) only ever sees
// their own notifications.
export const getMyNotifications = async (req, res, next) => {
  try {
    const notifications = await Notification.find({ recipient: req.user._id })
      .sort({ createdAt: -1 })
      .limit(50);

    const unreadCount = await Notification.countDocuments({
      recipient: req.user._id,
      isRead: false,
    });

    successRes(res, "Notifications fetched successfully.", notifications, null, 200, {
      unreadCount,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/notifications/unread-count — cheap poll-on-load for the bell
// badge before the socket connection is even established.
export const getUnreadCount = async (req, res, next) => {
  try {
    const unreadCount = await Notification.countDocuments({
      recipient: req.user._id,
      isRead: false,
    });

    successRes(res, "Unread count fetched successfully.", { unreadCount });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/notifications/:id/read
export const markAsRead = async (req, res, next) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipient: req.user._id },
      { isRead: true },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: "Notification not found.",
      });
    }

    successRes(res, "Notification marked as read.", notification);
  } catch (error) {
    next(error);
  }
};

// PATCH /api/notifications/read-all
export const markAllAsRead = async (req, res, next) => {
  try {
    await Notification.updateMany(
      { recipient: req.user._id, isRead: false },
      { isRead: true }
    );

    successRes(res, "All notifications marked as read.");
  } catch (error) {
    next(error);
  }
};

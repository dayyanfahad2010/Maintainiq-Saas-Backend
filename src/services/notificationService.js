import { Notification } from "../models/Notification.js";
import { User } from "../models/user.js";
import { emitToUser, emitToOrgStaff, emitToPlatform } from "../socket.js";
import { sendNotificationEmail } from "./sendEmail.js";

export async function notifyUser({
  recipient,
  organization,
  type,
  title,
  message,
  link = null,
  relatedIssue = null,
  relatedAsset = null,
  email = false,
}) {
  try {
    const notification = await Notification.create({
      recipient,
      organization,
      type,
      title,
      message,
      link,
      relatedIssue,
      relatedAsset,
    });

    emitToUser(recipient, "notification:new", notification);

    if (email) {
      const user = await User.findById(recipient).select("email");
      if (user?.email) {
        await sendNotificationEmail({ to: user.email, subject: title, text: message });
      }
    }

    return notification;
  } catch (error) {
    console.error("notifyUser failed:", error);
  }
}

// organization is required: without it this would notify every admin on
// the entire platform, across every tenant.
export async function notifyAdmins({
  organization,
  type,
  title,
  message,
  link = null,
  relatedIssue = null,
  relatedAsset = null,
  email = false,
}) {
  if (!organization) return;
  try {
    const admins = await User.find({ role: "admin", organization }).select("_id");
    await Promise.all(
      admins.map((admin) =>
        notifyUser({
          recipient: admin._id,
          organization,
          type,
          title,
          message,
          link,
          relatedIssue,
          relatedAsset,
          email,
        })
      )
    );
  } catch (error) {
    console.error("notifyAdmins failed:", error);
  }
}

// organization is required — without it this would leak the event to
// every tenant's dashboard, not just the one it happened in.
export function broadcastStaff(organization, event, payload) {
  if (!organization) return;
  try {
    emitToOrgStaff(organization, event, payload);
  } catch (error) {
    console.error("broadcastStaff failed:", error);
  }
}

export function broadcastPlatform(event, payload) {
  try {
    emitToPlatform(event, payload);
  } catch (error) {
    console.error("broadcastPlatform failed:", error);
  }
}

export async function notifyReporterByEmail({ reporterEmail, subject, text }) {
  if (!reporterEmail) return;
  try {
    await sendNotificationEmail({ to: reporterEmail, subject, text });
  } catch (error) {
    console.error("notifyReporterByEmail failed:", error);
  }
}

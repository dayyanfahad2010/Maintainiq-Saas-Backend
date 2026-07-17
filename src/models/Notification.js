import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    // Every notification belongs to exactly one staff user (admin or
    // technician). Public reporters aren't User accounts, so they're
    // reached via email instead — see notificationService.js.
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    organization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
    },

    type: {
      type: String,
      enum: [
        "issue_reported",
        "issue_assigned",
        "issue_status_changed",
        "maintenance_completed",
      ],
      required: true,
    },

    title: {
      type: String,
      required: true,
    },

    message: {
      type: String,
      required: true,
    },

    // Frontend route to deep-link into, e.g. "/app/issues/<id>".
    link: {
      type: String,
      default: null,
    },

    relatedIssue: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Issue",
      default: null,
    },

    relatedAsset: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Asset",
      default: null,
    },

    isRead: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

notificationSchema.index({ recipient: 1, createdAt: -1 });

export const Notification = mongoose.model("Notification", notificationSchema);

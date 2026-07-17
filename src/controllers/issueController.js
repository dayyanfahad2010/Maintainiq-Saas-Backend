import { Issue } from "../models/Issue.js";
import { Asset } from "../models/Asset.js";
import { User } from "../models/user.js";
import successRes from "../responseHandler/successResponse.js";
import { createHistory } from "../services/historyService.js";
import {
  notifyUser,
  broadcastStaff,
  notifyReporterByEmail,
} from "../services/notificationService.js";

export const getIssues = async (req, res, next) => {
  try {
    let issues;
    const orgFilter = { organization: req.user.organization };

    if (req.user.role === "admin") {
      issues = await Issue.find(orgFilter)
        .populate("asset", "name assetCode")
        .populate("assignedTechnician", "userName email")
        .sort({ createdAt: -1 });
    } else {
      issues = await Issue.find({
        ...orgFilter,
        assignedTechnician: req.user._id,
      })
        .populate("asset", "name assetCode")
        .populate("assignedTechnician", "userName email")
        .sort({ createdAt: -1 });
    }

    successRes(
      res,
      "Issues fetched successfully.",
      issues,
      null,
      200,
      { count: issues.length }
    );
  } catch (error) {
    next(error);
  }
};

export const getIssueById = async (req, res, next) => {
  try {
    const issue = await Issue.findOne({ _id: req.params.id, organization: req.user.organization })
      .populate("asset")
      .populate("assignedTechnician", "userName email");

    if (!issue) {
      return res.status(404).json({
        success: false,
        message: "Issue not found.",
      });
    }

    successRes(res, "Issue fetched successfully.", issue);
  } catch (error) {
    next(error);
  }
};

export const assignTechnician = async (req, res, next) => {
  try {
    const { assignedTechnician } = req.body;

    const issue = await Issue.findOne({ _id: req.params.id, organization: req.user.organization });

    if (!issue) {
      return res.status(404).json({
        success: false,
        message: "Issue not found.",
      });
    }

    // A technician can only ever be assigned from within the same
    // organization as the issue — otherwise an admin could (accidentally
    // or otherwise) hand a tenant's work to someone outside it.
    const technician = await User.findOne({
      _id: assignedTechnician,
      organization: req.user.organization,
      role: "technician",
    });
    if (!technician) {
      const error = new Error("Technician not found in your organization.");
      error.statusCode = 400;
      throw error;
    }

    issue.assignedTechnician = assignedTechnician;
    issue.status = "Assigned";

    await issue.save();
   
    await createHistory({
        asset: issue.asset,
        organization: req.user.organization,
        issue: issue._id,
        performedBy: req.user._id,
        action: "Issue Assigned",
        details: "Issue assigned to technician.",
    });

    notifyUser({
      recipient: assignedTechnician,
      organization: req.user.organization,
      type: "issue_assigned",
      title: "New issue assigned to you",
      message: `"${issue.title}" (${issue.issueNumber}) has been assigned to you.`,
      link: `/app/issues/${issue._id}`,
      relatedIssue: issue._id,
      relatedAsset: issue.asset,
      email: true,
    });
    broadcastStaff(req.user.organization, "issue:assigned", { issue });

    successRes(res, "Technician assigned successfully.", issue);
  } catch (error) {
    next(error);
  }
};

export const updateIssueStatus = async (req, res, next) => {
  try {
    const { status } = req.body;

    const issue = await Issue.findOne({ _id: req.params.id, organization: req.user.organization });

    if (!issue) {
      return res.status(404).json({
        success: false,
        message: "Issue not found.",
      });
    }

    issue.status = status;

    await issue.save();

    const asset = await Asset.findById(issue.asset);

    if (asset) {
      switch (status) {
        case "Inspection Started":
          asset.status = "Under Inspection";
          break;

        case "Maintenance In Progress":
          asset.status = "Under Maintenance";
          break;

        case "Resolved":
          asset.status = "Operational";
          break;

        default:
          break;
      }

      await asset.save();
    }
    await createHistory({
        asset: issue.asset,
        organization: req.user.organization,
        issue: issue._id,
        performedBy: req.user._id,
        action: `Issue status changed to ${status}`,
        details: `Issue status updated to "${status}".`,
    });

    // Live-update every staff dashboard's issue list/board in this
    // organization, regardless of who's viewing it or whether it's
    // assigned to them.
    broadcastStaff(req.user.organization, "issue:statusUpdated", { issue });

    // The original reporter isn't a User account (it's a name/email typed
    // into the public QR form), so they can only be reached by email, not
    // an in-app Notification.
    if (status === "Resolved" && issue.reporterEmail) {
      notifyReporterByEmail({
        reporterEmail: issue.reporterEmail,
        subject: `Your reported issue has been resolved`,
        text: `Hi ${issue.reporterName || "there"},\n\nThe issue you reported — "${issue.title}" (${issue.issueNumber}) — has been marked as resolved.\n\nThanks for flagging it.\n\nThe MaintainIQ Team`,
      });
    }

    successRes(res, "Issue status updated successfully.", issue);
  } catch (error) {
    next(error);
  }
};

export const getAssignedIssues = async (req, res, next) => {
  try {
    const issues = await Issue.find({
      organization: req.user.organization,
      assignedTechnician: req.user._id,
    })
      .populate("asset", "name assetCode location")
      .sort({ createdAt: -1 });

    successRes(
      res,
      "Assigned issues fetched successfully.",
      issues,
      null,
      200,
      {
        count: issues.length,
      }
    );
  } catch (error) {
    next(error);
  }
};

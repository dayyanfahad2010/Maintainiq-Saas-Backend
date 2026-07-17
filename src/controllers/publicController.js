import { Asset } from "../models/Asset.js";
import { History } from "../models/History.js";
import { Issue } from "../models/Issue.js";
import successRes from "../responseHandler/successResponse.js";
import { createHistory } from "../services/historyService.js";
import uploadImages from "../utils/uploadImages.js";
import { notifyAdmins, broadcastStaff } from "../services/notificationService.js";

export const getPublicAsset = async (req, res,next) => {
  try {
    const { assetCode } = req.params;

    const asset = await Asset.findOne({ assetCode }).select(
      "name assetCode category location condition status lastServiceDate nextServiceDate publicUrl qrCode"
    );

    if (!asset) {
      const error =new Error("Asset not found");
      error.statusCode= 404;
      throw error;
    }

    successRes(res,"Asset Fetched Succesfully",asset)
  } catch (error) {
    next(error)
  }
};

export const reportIssue = async (req, res,next) => {
  try {
    const { assetCode } = req.params;

    const {
      title,
      description,
      category,
      priority,
      reporterName,
      reporterEmail,
      evidence,
      aiSuggestions,
    } = req.body;

    const asset = await Asset.findOne({ assetCode });

    if (!asset) {
        const error =new Error("Asset not found");
      error.statusCode= 404;
      throw error;
    }

    // Evidence can arrive either as uploaded files (multipart, from the QR
    // report form) or as an already-hosted URL array (JSON requests).
    let evidenceUrls = [];
    if (req.files?.length) {
      const uploaded = await uploadImages(req.files);
      evidenceUrls = uploaded.map((f) => f.url);
    } else if (Array.isArray(evidence)) {
      evidenceUrls = evidence;
    } else if (typeof evidence === "string" && evidence) {
      try {
        evidenceUrls = JSON.parse(evidence);
      } catch {
        evidenceUrls = [evidence];
      }
    }

    let parsedAiSuggestions = aiSuggestions;
    if (typeof aiSuggestions === "string" && aiSuggestions) {
      try {
        parsedAiSuggestions = JSON.parse(aiSuggestions);
      } catch {
        parsedAiSuggestions = undefined;
      }
    }

    const issueNumber = `ISS-${Date.now()}`;

    const issue = await Issue.create({
      issueNumber,
      asset: asset._id,
      organization: asset.organization,
      title,
      description,
      category,
      priority,
      reporterName,
      reporterEmail,
      evidence: evidenceUrls,
      aiSuggestions: parsedAiSuggestions,
    });

  await createHistory({
    asset: asset._id,
    organization: asset.organization,
    issue: issue._id,
    action: "Issue Reported",
    details: "A new issue has been reported.",
    });
    asset.status = "Issue Reported";
    await asset.save();

    // Fire-and-forget: don't make the public reporter wait on notification
    // delivery, and never let a notification/email hiccup fail their report.
    notifyAdmins({
      organization: asset.organization,
      type: "issue_reported",
      title: "New issue reported",
      message: `"${issue.title}" reported on ${asset.name} (${asset.assetCode}).`,
      link: `/app/issues/${issue._id}`,
      relatedIssue: issue._id,
      relatedAsset: asset._id,
      email: true,
    });
    broadcastStaff(asset.organization, "issue:new", { issue, asset });

   successRes(res,"Issue reported successfully.",{ asset, issue });
  } catch (error) {
    next(error);
  }
};
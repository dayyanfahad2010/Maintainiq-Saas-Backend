import mongoose from "mongoose";
import { Asset } from "../models/Asset.js";
import { Issue } from "../models/Issue.js";
import { Maintenance } from "../models/Maintenance.js";
import successRes from "../responseHandler/successResponse.js";

export const getAdminSummary = async (req, res,next) => {
  try {
    const organization = req.user.organization;

    const totalAssets = await Asset.countDocuments({ organization });
    const totalIssues = await Issue.countDocuments({ organization });
    const operationalAssets = await Asset.countDocuments({
      organization,
      status: "Operational",
    });
    const underMaintenance = await Asset.countDocuments({
      organization,
      status: "Under Maintenance",
    });

    const outOfService = await Asset.countDocuments({
      organization,
      status: "Out of Service",
    });

    const resolvedIssues = await Issue.countDocuments({
      organization,
      status: "Resolved",
    });

    const pendingIssues = await Issue.countDocuments({
      organization,
      status: {
        $nin: ["Resolved", "Closed"],
      },
    });

    successRes(res,"Dashboard States Fetched Successfully",{
        totalAssets,
        totalIssues,
        operationalAssets,
        underMaintenance,
        outOfService,
        resolvedIssues,
        pendingIssues,
    });
  } catch (error) {
    next(error)
  }
};

export const getTechnicianSummary = async (req, res,next) => {
  try {
    const technicianId = req.user._id;
    const organization = req.user.organization;

    const assigned = await Issue.countDocuments({
      organization,
      assignedTechnician: technicianId,
    });

    const inProgress = await Issue.countDocuments({
      organization,
      assignedTechnician: technicianId,
      status: "Maintenance In Progress",
    });

    const waitingForParts = await Issue.countDocuments({
      organization,
      assignedTechnician: technicianId,
      status: "Waiting for Parts",
    });

    const resolved = await Issue.countDocuments({
      organization,
      assignedTechnician: technicianId,
      status: "Resolved",
    });

    successRes(res,"Technician States Fetched Successfully",{
        assigned,
        inProgress,
        waitingForParts,
        resolved,
      })
  } catch (error) {
        next(error)

  }
};

// This is the implementation actually wired to GET /api/issue (issueRoutes.js
// imports getIssues from here, not from issueController.js).
export const getIssues = async (req, res, next) => {
  try {
    let issues;
    const organization = req.user.organization;

    if (req.user.role === "admin") {
      issues = await Issue.find({ organization })
        .populate("asset", "name assetCode")
        .populate("assignedTechnician", "userName email")
        .sort({ createdAt: -1 });
    } else {
      issues = await Issue.find({
        organization,
        assignedTechnician: req.user._id,
      })
        .populate("asset", "name assetCode")
        .populate("assignedTechnician", "userName email")
        .sort({ createdAt: -1 });
    }

    successRes(res,"Issues Fetched Successfully",issues,null,200,{count:issues.length})
  } catch (error) {
    next(error)
  }
};

// GET /api/dashboard/admin/analytics
// Aggregated data for the analytics dashboard: cost trends, top problem
// assets, technician performance, and category/status breakdowns — all
// scoped to the requesting admin's organization.
export const getAdminAnalytics = async (req, res, next) => {
  try {
    const organization = new mongoose.Types.ObjectId(req.user.organization);

    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
    sixMonthsAgo.setDate(1);
    sixMonthsAgo.setHours(0, 0, 0, 0);

    const [
      monthlyCostRaw,
      topProblematicAssetsRaw,
      technicianPerformanceRaw,
      issuesByCategoryRaw,
      issuesByStatusRaw,
      resolutionTimes,
    ] = await Promise.all([
      // Monthly maintenance cost for the last 6 months
      Maintenance.aggregate([
        { $match: { organization, completedAt: { $gte: sixMonthsAgo } } },
        {
          $group: {
            _id: { year: { $year: "$completedAt" }, month: { $month: "$completedAt" } },
            totalCost: { $sum: "$cost" },
            count: { $sum: 1 },
          },
        },
        { $sort: { "_id.year": 1, "_id.month": 1 } },
      ]),

      // Top 5 most problematic assets by issue count
      Issue.aggregate([
        { $match: { organization } },
        { $group: { _id: "$asset", issueCount: { $sum: 1 } } },
        { $sort: { issueCount: -1 } },
        { $limit: 5 },
        {
          $lookup: {
            from: "assets",
            localField: "_id",
            foreignField: "_id",
            as: "asset",
          },
        },
        { $unwind: { path: "$asset", preserveNullAndEmptyArrays: true } },
        {
          $project: {
            _id: 0,
            assetId: "$_id",
            assetName: "$asset.name",
            assetCode: "$asset.assetCode",
            issueCount: 1,
          },
        },
      ]),

      // Technician performance: resolved-issue count per technician
      Issue.aggregate([
        { $match: { organization, assignedTechnician: { $ne: null }, status: { $in: ["Resolved", "Closed"] } } },
        { $group: { _id: "$assignedTechnician", resolvedCount: { $sum: 1 } } },
        { $sort: { resolvedCount: -1 } },
        { $limit: 8 },
        {
          $lookup: {
            from: "users",
            localField: "_id",
            foreignField: "_id",
            as: "technician",
          },
        },
        { $unwind: { path: "$technician", preserveNullAndEmptyArrays: true } },
        {
          $project: {
            _id: 0,
            technicianId: "$_id",
            technicianName: "$technician.userName",
            resolvedCount: 1,
          },
        },
      ]),

      // Issues grouped by category
      Issue.aggregate([
        { $match: { organization } },
        { $group: { _id: "$category", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),

      // Issues grouped by status
      Issue.aggregate([
        { $match: { organization } },
        { $group: { _id: "$status", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),

      // Rough resolution-time proxy: time between an issue's creation and
      // its last update, for resolved/closed issues (used to estimate
      // average downtime since there's no explicit downtime tracking).
      Issue.find(
        { organization, status: { $in: ["Resolved", "Closed"] } },
        { createdAt: 1, updatedAt: 1 }
      ).limit(500),
    ]);

    const monthNames = [
      "Jan", "Feb", "Mar", "Apr", "May", "Jun",
      "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
    ];
    const monthlyCost = monthlyCostRaw.map((m) => ({
      label: `${monthNames[m._id.month - 1]} ${m._id.year}`,
      totalCost: m.totalCost || 0,
      count: m.count,
    }));

    const avgResolutionHours =
      resolutionTimes.length > 0
        ? Math.round(
            resolutionTimes.reduce(
              (sum, i) => sum + (new Date(i.updatedAt) - new Date(i.createdAt)) / 3600000,
              0
            ) / resolutionTimes.length
          )
        : null;

    successRes(res, "Analytics fetched successfully.", {
      monthlyCost,
      topProblematicAssets: topProblematicAssetsRaw,
      technicianPerformance: technicianPerformanceRaw,
      issuesByCategory: issuesByCategoryRaw.map((c) => ({ label: c._id || "Uncategorized", count: c.count })),
      issuesByStatus: issuesByStatusRaw.map((s) => ({ label: s._id, count: s.count })),
      avgResolutionHours,
    });
  } catch (error) {
    next(error);
  }
};

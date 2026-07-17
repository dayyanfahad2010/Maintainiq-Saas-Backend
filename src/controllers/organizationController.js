import { Organization } from "../models/Organization.js";
import { User } from "../models/user.js";
import { Asset } from "../models/Asset.js";
import { Issue } from "../models/Issue.js";
import { Maintenance } from "../models/Maintenance.js";
import { History } from "../models/History.js";
import { Notification } from "../models/Notification.js";
import { generateUniqueSlug } from "../utils/slugify.js";
import successRes from "../responseHandler/successResponse.js";
import { emitToPlatform } from "../socket.js";

// GET /api/organizations — every workspace on the platform, with quick
// per-tenant counts for the super-admin console.
export const getOrganizations = async (req, res, next) => {
  try {
    const organizations = await Organization.find().sort({ createdAt: -1 });

    const withCounts = await Promise.all(
      organizations.map(async (org) => {
        const [userCount, assetCount, issueCount] = await Promise.all([
          User.countDocuments({ organization: org._id }),
          Asset.countDocuments({ organization: org._id }),
          Issue.countDocuments({ organization: org._id }),
        ]);
        return { ...org.toObject(), userCount, assetCount, issueCount };
      })
    );

    successRes(res, "Organizations fetched successfully.", withCounts, null, 200, {
      count: withCounts.length,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/organizations/:id
export const getOrganizationById = async (req, res, next) => {
  try {
    const organization = await Organization.findById(req.params.id);
    if (!organization) {
      const error = new Error("Organization not found.");
      error.statusCode = 404;
      throw error;
    }

    const [userCount, assetCount, issueCount, maintenanceCount] = await Promise.all([
      User.countDocuments({ organization: organization._id }),
      Asset.countDocuments({ organization: organization._id }),
      Issue.countDocuments({ organization: organization._id }),
      Maintenance.countDocuments({ organization: organization._id }),
    ]);

    successRes(res, "Organization fetched successfully.", {
      ...organization.toObject(),
      userCount,
      assetCount,
      issueCount,
      maintenanceCount,
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/organizations — the super admin manually provisioning a new
// tenant workspace (as opposed to a self-serve admin signup, which creates
// one implicitly — see authController.signUp).
export const createOrganization = async (req, res, next) => {
  try {
    const { name } = req.body;
    if (!name || !name.trim()) throw new Error("Organization name is required.");

    const slug = await generateUniqueSlug(name);
    const organization = await Organization.create({ name: name.trim(), slug });

    emitToPlatform("organization:created", organization);
    successRes(res, "Organization created successfully.", organization, null, 201);
  } catch (error) {
    next(error);
  }
};

// PATCH /api/organizations/:id/suspend — locks every user in that org out
// at their next login (existing sessions expire naturally within 3h).
export const suspendOrganization = async (req, res, next) => {
  try {
    const organization = await Organization.findByIdAndUpdate(
      req.params.id,
      { status: "suspended" },
      { new: true }
    );
    if (!organization) {
      const error = new Error("Organization not found.");
      error.statusCode = 404;
      throw error;
    }

    emitToPlatform("organization:updated", organization);
    successRes(res, "Organization suspended.", organization);
  } catch (error) {
    next(error);
  }
};

// PATCH /api/organizations/:id/activate
export const activateOrganization = async (req, res, next) => {
  try {
    const organization = await Organization.findByIdAndUpdate(
      req.params.id,
      { status: "active" },
      { new: true }
    );
    if (!organization) {
      const error = new Error("Organization not found.");
      error.statusCode = 404;
      throw error;
    }

    emitToPlatform("organization:updated", organization);
    successRes(res, "Organization activated.", organization);
  } catch (error) {
    next(error);
  }
};

// DELETE /api/organizations/:id — a full, irreversible teardown of the
// tenant: its users, assets, issues, maintenance records, history, and
// notifications all go with it. There's no "soft delete" here on purpose —
// suspend is the reversible action; delete is the permanent one.
export const deleteOrganization = async (req, res, next) => {
  try {
    const organization = await Organization.findById(req.params.id);
    if (!organization) {
      const error = new Error("Organization not found.");
      error.statusCode = 404;
      throw error;
    }

    const orgId = organization._id;
    await Promise.all([
      User.deleteMany({ organization: orgId }),
      Asset.deleteMany({ organization: orgId }),
      Issue.deleteMany({ organization: orgId }),
      Maintenance.deleteMany({ organization: orgId }),
      History.deleteMany({ organization: orgId }),
      Notification.deleteMany({ organization: orgId }),
    ]);
    await organization.deleteOne();

    emitToPlatform("organization:deleted", { _id: orgId });
    successRes(res, "Organization and all of its data have been deleted.");
  } catch (error) {
    next(error);
  }
};

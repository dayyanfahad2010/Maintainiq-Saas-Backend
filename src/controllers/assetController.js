import { Asset } from "../models/Asset.js";
import { createHistory } from "../services/historyService.js";
import successRes from "../responseHandler/successResponse.js";

export const createAsset = async (req, res,next) => {
  try {
    const {
      name,
      assetCode,
      category,
      location,
      condition,
      assignedTechnician,
      lastServiceDate,
      nextServiceDate,
      qrCode,
      publicUrl,
    } = req.body;

    // assetCode stays globally unique across every tenant so the public
    // QR-scan URL can resolve an asset by code alone with no org in the
    // path.
    const assetExists = await Asset.findOne({ assetCode });

    if (assetExists) {
      const error =new Error("Asset code already exists.");
      error.statusCode= 401;
      throw error;
    }

    const asset = await Asset.create({
      name,
      assetCode,
      category,
      location,
      condition,
      assignedTechnician,
      lastServiceDate,
      nextServiceDate,
      qrCode,
      publicUrl,
      createdBy: req.user._id,
      organization: req.user.organization,
    });
    await createHistory({
        asset: asset._id,
        organization: req.user.organization,
        performedBy: req.user._id,
        action: "Asset Created",
        details: `${asset.name} has been registered.`,
    });
    successRes(res,"Asset created successfully.",asset)
  } catch (error) {
    next(error);
  }
};


export const getAssets = async (req, res,next) => {
  try {
    const { search, status, category, location } = req.query;

    let query = { organization: req.user.organization };

    if (search) {
      query.name = {
        $regex: search,
        $options: "i",
      };
    }

    if (status) query.status = status;
    if (category) query.category = category;
    if (location) query.location = location;

    const assets = await Asset.find(query)
      .populate("assignedTechnician", "userName email")
      .populate("createdBy", "userName email")
      .sort({ createdAt: -1 });

    successRes(res,"Assets fetched successfully",assets,null,200,{count:assets.length});
  } catch (error) {
    next(error);
  }
};

export const getAssetById = async (req, res,next) => {
  try {
    const asset = await Asset.findOne({ _id: req.params.id, organization: req.user.organization })
      .populate("assignedTechnician", "userName email")
      .populate("createdBy", "userName email");

    if (!asset) {
      const error =new Error("Asset not found.")
      error.statusCode=400;
      throw error;
    }

    successRes(res,"Asset Fetched Successfully",asset)
  } catch (error) {
    next(error);
  }
};

export const updateAsset = async (req, res ,next) => {
  try {
    const asset = await Asset.findOne({ _id: req.params.id, organization: req.user.organization });

    if (!asset) {
      const error =new Error("Asset not found");
      error.statusCode= 404;
      throw error;
    }

    // organization is never client-settable — strip it even if someone
    // tries to pass it in the body.
    const { organization, ...updates } = req.body;

    const updatedAsset = await Asset.findByIdAndUpdate(
      req.params.id,
      updates,
      {
        new: true,
        runValidators: true,
      }
    );
   await createHistory({
      asset: updatedAsset._id,
      organization: req.user.organization,
      performedBy: req.user._id,
      action: "Asset Updated",
      details: `${updatedAsset.name} details updated.`,
  });
    successRes(res,"Asset updated successfully.",updatedAsset)
  } catch (error) {
    next(error);
  }
};

export const deleteAsset = async (req, res,next) => {
  try {
    const asset = await Asset.findOne({ _id: req.params.id, organization: req.user.organization });

    if (!asset) {
      const error =new Error("Asset not found");
      error.statusCode= 404;
      throw error;
    }

    asset.status = "Retired";
    await asset.save();
   
    await createHistory({
      asset: asset._id,
      organization: req.user.organization,
      performedBy: req.user._id,
      action: "Asset Retired",
      details: `${asset.name} retired.`,
  });
    successRes(res,"Asset deleted successfully.")
  } catch (error) {
   next(error);
  }
};

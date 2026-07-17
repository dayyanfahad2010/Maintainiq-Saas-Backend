import { History } from "../models/History.js";

export const createHistory = async ({
  asset,
  organization,
  issue = null,
  performedBy = null,
  action,
  details = "",
}) => {
  try {
    await History.create({
      asset,
      organization,
      issue,
      performedBy,
      action,
      details,
    });
  } catch (error) {
    console.error("History Error:", error.message);
  }
};

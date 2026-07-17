import bcrypt from "bcrypt";
import { User } from "../models/user.js";
import successRes from "../responseHandler/successResponse.js";

// GET /api/users?role=technician
// Lets admins populate a real dropdown when assigning work, instead of
// having to paste a raw MongoDB ObjectId. Scoped to the admin's own
// organization — never shows staff from other tenants.
export const getUsers = async (req, res, next) => {
  try {
    const { role } = req.query;

    const query = { organization: req.user.organization };
    if (role) query.role = role;

    const users = await User.find(query)
      .select("userName email role")
      .sort({ userName: 1 });

    successRes(res, "Users fetched successfully.", users, null, 200, {
      count: users.length,
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/users — an org admin adding a technician directly, without the
// technician needing to know/enter the organization's join code themselves.
export const createUser = async (req, res, next) => {
  try {
    const { userName, email, password } = req.body;
    if (!userName || !email || !password) throw new Error("All fields are required.");
    if (password.length < 8) throw new Error("Password must be at least 8 characters.");

    const existing = await User.findOne({ email });
    if (existing) {
      const error = new Error("This email is already registered.");
      error.statusCode = 400;
      throw error;
    }

    const hashedPassword = await bcrypt.hash(password, 14);

    // Role and organization are never client-settable here — an admin can
    // only ever create technicians inside their own organization.
    const user = await User.create({
      userName,
      email,
      password: hashedPassword,
      role: "technician",
      organization: req.user.organization,
    });

    successRes(
      res,
      "Technician created successfully.",
      { _id: user._id, userName: user.userName, email: user.email, role: user.role },
      null,
      201
    );
  } catch (error) {
    next(error);
  }
};

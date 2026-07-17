import { User } from "../models/user.js";
import { Organization } from "../models/Organization.js";
import { generateUniqueSlug } from "../utils/slugify.js";
import bcrypt from "bcrypt"
import successRes from "../responseHandler/successResponse.js";
import sendEmail from "../services/sendEmail.js";
import jwt from "jsonwebtoken";

const getCookieOptions = (req) => {
  const isHttps = req.secure || req.headers["x-forwarded-proto"] === "https";
  return {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? "none" : "lax",
    maxAge: 3 * 60 * 60 * 1000,
  };
};

const formatUser = (user) => ({
  _id: user._id,
  userName: user.userName,
  email: user.email,
  role: user.role,
  organization: user.organization
    ? {
        _id: user.organization._id,
        name: user.organization.name,
        slug: user.organization.slug,
        status: user.organization.status,
      }
    : null,
});

const signUp = async (req, res, next) => {
    try {
        const { userName, email, password, role, organizationName, organizationCode } = req.body;
        if (!userName || !email || !password) throw new Error("All Fields Are Required");
        const userFound = await User.findOne({ email });
        if (userFound) {
            const error = new Error("This Email is already Registered");
            error.statusCode = 400;
            throw error;
        }
        if (password.length < 8) throw new Error("Password must be greater than 8 characters");

        const allowedRoles = ["admin", "technician"];
        const finalRole = allowedRoles.includes(role) ? role : "technician";

        let organization;
        if (finalRole === "admin") {
            if (!organizationName || !organizationName.trim()) {
                const error = new Error("Organization name is required to set up your workspace.");
                error.statusCode = 400;
                throw error;
            }
            const slug = await generateUniqueSlug(organizationName);
            organization = await Organization.create({ name: organizationName.trim(), slug });
        } else {
            if (!organizationCode || !organizationCode.trim()) {
                const error = new Error("An organization code is required to join as a technician.");
                error.statusCode = 400;
                throw error;
            }
            organization = await Organization.findOne({ slug: organizationCode.trim().toLowerCase() });
            if (!organization) {
                const error = new Error("Organization not found. Double-check the code with your admin.");
                error.statusCode = 404;
                throw error;
            }
            if (organization.status === "suspended") {
                const error = new Error("This organization's workspace is currently suspended.");
                error.statusCode = 403;
                throw error;
            }
        }

        const hashedPass = await bcrypt.hash(password, 14);
        const user = await User.create({
            userName,
            email,
            password: hashedPass,
            role: finalRole,
            organization: organization._id,
        });
        const data = formatUser({ ...user.toObject(), organization });
        successRes(res, "User SignUp Successfully", data);
    } catch (error) {
        next(error);
    }
}

const bootstrapSuperAdmin = async (req, res, next) => {
    try {
        const existing = await User.findOne({ role: "super_admin" });
        if (existing) {
            const error = new Error("A super admin has already been provisioned for this platform.");
            error.statusCode = 403;
            throw error;
        }

        const { userName, email, password } = req.body;
        if (!userName || !email || !password) throw new Error("All Fields Are Required");
        if (password.length < 8) throw new Error("Password must be greater than 8 characters");

        const userFound = await User.findOne({ email });
        if (userFound) {
            const error = new Error("This Email is already Registered");
            error.statusCode = 400;
            throw error;
        }

        const hashedPass = await bcrypt.hash(password, 14);
        const user = await User.create({
            userName,
            email,
            password: hashedPass,
            role: "super_admin",
            organization: null,
        });
        successRes(res, "Super admin provisioned successfully.", formatUser(user));
    } catch (error) {
        next(error);
    }
}

const login = async (req, res, next) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) throw new Error("Email or Password Are Required");
        const user = await User.findOne({ email }).populate("organization", "name slug status");
        if (!user) {
            const error = new Error("User not Found");
            error.statusCode = 404;
            throw error;
        }
        const isPasswordMatched = await bcrypt.compare(password, user.password);
        if (!isPasswordMatched) {
            const error = new Error("Invalid Credentails");
            error.statusCode = 401;
            throw error;
        }
        if (user.organization && user.organization.status === "suspended") {
            const error = new Error("Your organization's workspace has been suspended. Contact your platform administrator.");
            error.statusCode = 403;
            throw error;
        }
        const { _id, role } = user;
        const token = jwt.sign({
            _id, email, role, organization: user.organization?._id || null,
        },
            process.env.JWT_SCRET_KEY,
            { expiresIn: '3h' }
        )
        res.cookie("token", token, getCookieOptions(req));
        successRes(res, "User Login Successfully", formatUser(user), token);
    } catch (error) {
        next(error);
    }
}
const forgotPassword = async (req, res, next) => {
    try {
        const { email } = req.body;
        if (!email) throw new Error("Email is Required");
        const user = await User.findOne({ email });
        if (!user) {
            const error = new Error("User not Found");
            error.statusCode = 404;
            throw error;
        }
        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        await sendEmail(email, otp);
        const hashedOTP = await bcrypt.hash(otp, 12);
        user.otp = hashedOTP;
        user.otpExpires = new Date(Date.now() + 10 * 60 * 1000);
        await user.save();
        successRes(res, "OTP Send Successfully");
    } catch (error) {
        next(error);
    }
}
const resetPassword = async (req, res, next) => {
    try {
        const { email, otp, password } = req.body;
        if (!email || !otp || !password) throw new Error("All fields Are Required");
        const user = await User.findOne({ email });
        if (!user) {
            const error = new Error("User not Found");
            error.statusCode = 404;
            throw error;
        }
        const isOtpVerified = await bcrypt.compare(otp, user.otp);
        if (Date.now() > user.otpExpires) {
            const error = new Error("OTP Expired");
            error.statusCode = 400;
            throw error;
        }
        if (!isOtpVerified) {
            const error = new Error("Invalid OTP");
            error.statusCode = 400;
            throw error;
        }
        if (password.length < 8) {
            const error = new Error("Password must be at least 8 characters");
            error.statusCode = 400;
            throw error;
        }
        const hashedPassword = await bcrypt.hash(password, 14);
        user.password = hashedPassword;
        user.otp = null;
        user.otpExpires = null;
        await user.save();
        successRes(res, "Password reset Successfully");
    } catch (error) {
        next(error);
    }
}

const logout = (req, res, next) => {
    try {
        const { maxAge, ...clearOptions } = getCookieOptions(req);
        res.clearCookie("token", clearOptions);
        successRes(res, "User Logged out successfully");

    } catch (error) {
        next(error);
    }
};
const profile = async (req, res, next) => {
    try {
        const user = await User.findById(req.user._id).populate("organization", "name slug status");
        if (!user) {
            const error = new Error("User not found.");
            error.statusCode = 404;
            throw error;
        }
        successRes(
            res,
            "Profile fetched successfully.",
            formatUser(user)
        );
    } catch (error) {
        next(error);
    }
};

export { signUp, login, forgotPassword, resetPassword, logout, profile, bootstrapSuperAdmin };

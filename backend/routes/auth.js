const crypto = require("crypto");
const express = require("express");
const bcrypt = require("bcryptjs");
const { z } = require("zod");
const User = require("../models/User");
const asyncHandler = require("../utils/asyncHandler");
const validate = require("../middleware/validate");
const { authenticate } = require("../middleware/auth");
const { ApiError } = require("../utils/apiError");
const {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  hashToken,
} = require("../utils/tokens");
const { getCookieOptions } = require("../config/env");
const { logAudit } = require("../utils/audit");

const router = express.Router();

const registerSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  department: z.string().max(100).optional(),
  phone: z.string().max(30).optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const forgotSchema = z.object({ email: z.string().email() });
const resetSchema = z.object({
  token: z.string().min(10),
  password: z.string().min(8).max(128),
});

const profileSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  department: z.string().max(100).optional(),
  phone: z.string().max(30).optional(),
  avatarUrl: z.string().url().or(z.literal("")).optional(),
});

const sanitizeUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  department: user.department,
  phone: user.phone,
  companyId: user.companyId,
  avatarUrl: user.avatarUrl,
  isActive: user.isActive,
  createdAt: user.createdAt,
});

router.post(
  "/register",
  validate(registerSchema),
  asyncHandler(async (req, res) => {
    const { name, email, password, department, phone } = req.body;
    const normalizedEmail = email.toLowerCase().trim();

    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      throw new ApiError(409, "An account with this email already exists");
    }

    // Bootstrap first account as admin when database is empty; all subsequent public signups are interns.
    const userCount = await User.countDocuments();
    const role = userCount === 0 ? "admin" : "intern";

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({
      name,
      email: normalizedEmail,
      passwordHash,
      role,
      department: department || "",
      phone: phone || "",
    });

    const accessToken = signAccessToken(user);
    const refreshToken = signRefreshToken(user);
    user.refreshTokenHash = hashToken(refreshToken);
    await user.save();

    await logAudit({ userId: user._id, action: "REGISTER", entity: "User", entityId: user._id, req });

    res.cookie("refreshToken", refreshToken, getCookieOptions());
    res.status(201).json({
      user: sanitizeUser(user),
      accessToken,
    });
  })
);

router.post(
  "/login",
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;
    const user = await User.findOne({ email: email.toLowerCase().trim() }).select(
      "+passwordHash +refreshTokenHash"
    );

    if (!user || !user.isActive) {
      throw new ApiError(401, "Invalid email or password");
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      throw new ApiError(401, "Invalid email or password");
    }

    const accessToken = signAccessToken(user);
    const refreshToken = signRefreshToken(user);
    user.refreshTokenHash = hashToken(refreshToken);
    await user.save();

    await logAudit({ userId: user._id, action: "LOGIN", entity: "User", entityId: user._id, req });

    res.cookie("refreshToken", refreshToken, getCookieOptions());
    res.json({
      user: sanitizeUser(user),
      accessToken,
    });
  })
);

router.post(
  "/refresh",
  asyncHandler(async (req, res) => {
    const token = req.cookies?.refreshToken || req.body?.refreshToken;
    if (!token) {
      throw new ApiError(401, "Refresh token missing");
    }

    let payload;
    try {
      payload = verifyRefreshToken(token);
    } catch {
      throw new ApiError(401, "Invalid or expired refresh token");
    }

    const user = await User.findById(payload.sub).select("+refreshTokenHash");
    if (!user || !user.isActive || user.refreshTokenHash !== hashToken(token)) {
      throw new ApiError(401, "Refresh token revoked or invalid");
    }

    const accessToken = signAccessToken(user);
    const nextRefreshToken = signRefreshToken(user);
    user.refreshTokenHash = hashToken(nextRefreshToken);
    await user.save();

    res.cookie("refreshToken", nextRefreshToken, getCookieOptions());
    res.json({ accessToken, user: sanitizeUser(user) });
  })
);

router.post(
  "/logout",
  authenticate,
  asyncHandler(async (req, res) => {
    await User.findByIdAndUpdate(req.user._id, { refreshTokenHash: null });
    await logAudit({ userId: req.user._id, action: "LOGOUT", entity: "User", entityId: req.user._id, req });
    res.clearCookie("refreshToken", getCookieOptions());
    res.json({ message: "Logged out" });
  })
);

router.post(
  "/forgot-password",
  validate(forgotSchema),
  asyncHandler(async (req, res) => {
    const user = await User.findOne({ email: req.body.email.toLowerCase().trim() });
    if (!user) {
      return res.json({ message: "If the email exists, reset instructions have been issued." });
    }

    const rawToken = crypto.randomBytes(32).toString("hex");
    user.resetTokenHash = hashToken(rawToken);
    user.resetTokenExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();

    const response = { message: "If the email exists, reset instructions have been issued." };
    if (process.env.NODE_ENV !== "production") {
      response.devResetToken = rawToken;
    }
    return res.json(response);
  })
);

router.post(
  "/reset-password",
  validate(resetSchema),
  asyncHandler(async (req, res) => {
    const user = await User.findOne({
      resetTokenHash: hashToken(req.body.token),
      resetTokenExpiresAt: { $gt: new Date() },
    }).select("+passwordHash +resetTokenHash +resetTokenExpiresAt");

    if (!user) {
      throw new ApiError(400, "Reset token is invalid or expired");
    }

    user.passwordHash = await bcrypt.hash(req.body.password, 12);
    user.resetTokenHash = null;
    user.resetTokenExpiresAt = null;
    user.refreshTokenHash = null;
    await user.save();

    await logAudit({ userId: user._id, action: "RESET_PASSWORD", entity: "User", entityId: user._id, req });
    res.json({ message: "Password updated successfully" });
  })
);

router.get(
  "/me",
  authenticate,
  asyncHandler(async (req, res) => {
    res.json({ user: sanitizeUser(req.user) });
  })
);

router.patch(
  "/profile",
  authenticate,
  validate(profileSchema),
  asyncHandler(async (req, res) => {
    const updates = {};
    for (const key of ["name", "department", "phone", "avatarUrl"]) {
      if (req.body[key] !== undefined) updates[key] = req.body[key];
    }
    const updated = await User.findByIdAndUpdate(req.user._id, updates, { new: true });
    res.json({ user: sanitizeUser(updated) });
  })
);

module.exports = router;

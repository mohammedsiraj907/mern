const express = require("express");
const bcrypt = require("bcryptjs");
const { z } = require("zod");
const User = require("../models/User");
const asyncHandler = require("../utils/asyncHandler");
const validate = require("../middleware/validate");
const { authenticate, authorize } = require("../middleware/auth");
const { ApiError } = require("../utils/apiError");
const { logAudit } = require("../utils/audit");

const router = express.Router();

const createUserSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  role: z.enum(["admin", "mentor", "faculty", "intern", "hr"]),
  department: z.string().max(100).optional(),
  phone: z.string().max(30).optional(),
  companyId: z.string().nullable().optional(),
});

const updateUserSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  role: z.enum(["admin", "mentor", "faculty", "intern", "hr"]).optional(),
  department: z.string().max(100).optional(),
  phone: z.string().max(30).optional(),
  companyId: z.string().nullable().optional(),
  isActive: z.boolean().optional(),
});

router.use(authenticate);

router.get(
  "/",
  authorize("admin", "faculty", "hr", "mentor"),
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.role) filter.role = req.query.role;
    if (req.query.department) filter.department = req.query.department;
    if (req.query.isActive !== undefined) filter.isActive = req.query.isActive === "true";

    const users = await User.find(filter)
      .populate("companyId", "name industry")
      .sort({ createdAt: -1 });
    res.json({ users });
  })
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    if (req.user.role !== "admin" && String(req.user._id) !== String(req.params.id)) {
      throw new ApiError(403, "Insufficient permissions to view this user");
    }
    const user = await User.findById(req.params.id).populate("companyId", "name industry");
    if (!user) throw new ApiError(404, "User not found");
    res.json({ user });
  })
);

router.post(
  "/",
  authorize("admin"),
  validate(createUserSchema),
  asyncHandler(async (req, res) => {
    const existing = await User.findOne({ email: req.body.email.toLowerCase().trim() });
    if (existing) throw new ApiError(409, "Email already in use");

    const passwordHash = await bcrypt.hash(req.body.password, 12);
    const user = await User.create({
      ...req.body,
      email: req.body.email.toLowerCase().trim(),
      passwordHash,
      companyId: req.body.companyId || null,
    });

    await logAudit({
      userId: req.user._id,
      action: "CREATE_USER",
      entity: "User",
      entityId: user._id,
      metadata: { role: user.role },
      req,
    });

    const sanitized = await User.findById(user._id).populate("companyId", "name industry");
    res.status(201).json({ user: sanitized });
  })
);

router.patch(
  "/:id",
  authorize("admin"),
  validate(updateUserSchema),
  asyncHandler(async (req, res) => {
    const user = await User.findByIdAndUpdate(req.params.id, req.body, { new: true }).populate(
      "companyId",
      "name industry"
    );
    if (!user) throw new ApiError(404, "User not found");

    await logAudit({
      userId: req.user._id,
      action: "UPDATE_USER",
      entity: "User",
      entityId: user._id,
      metadata: req.body,
      req,
    });

    res.json({ user });
  })
);

router.delete(
  "/:id",
  authorize("admin"),
  asyncHandler(async (req, res) => {
    if (String(req.user._id) === String(req.params.id)) {
      throw new ApiError(400, "Admin cannot deactivate their own account");
    }
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { isActive: false, refreshTokenHash: null },
      { new: true }
    );
    if (!user) throw new ApiError(404, "User not found");

    await logAudit({
      userId: req.user._id,
      action: "DEACTIVATE_USER",
      entity: "User",
      entityId: user._id,
      req,
    });

    res.json({ message: "User deactivated", user });
  })
);

module.exports = router;

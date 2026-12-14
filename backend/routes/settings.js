const express = require("express");
const { z } = require("zod");
const Setting = require("../models/Setting");
const AuditLog = require("../models/AuditLog");
const asyncHandler = require("../utils/asyncHandler");
const validate = require("../middleware/validate");
const { authenticate, authorize } = require("../middleware/auth");
const { logAudit } = require("../utils/audit");

const router = express.Router();

const updateSettingsSchema = z.object({
  activeAcademicTerm: z.string().min(2).max(50).optional(),
  minAttendancePercent: z.number().min(0).max(100).optional(),
  minPassingScore: z.number().min(0).max(100).optional(),
  gradingScale: z
    .array(
      z.object({
        grade: z.string().min(1).max(10),
        minPercent: z.number().min(0).max(100),
        maxPercent: z.number().min(0).max(100),
      })
    )
    .min(1)
    .optional(),
  emailTemplates: z
    .object({
      evaluationDueSubject: z.string().optional(),
      evaluationDueBody: z.string().optional(),
      certificateIssuedSubject: z.string().optional(),
      certificateIssuedBody: z.string().optional(),
    })
    .optional(),
});

router.use(authenticate);

router.get(
  "/",
  asyncHandler(async (_req, res) => {
    let settings = await Setting.findOne({ key: "global" });
    if (!settings) {
      settings = await Setting.create({ key: "global" });
    }
    res.json({ settings });
  })
);

router.put(
  "/",
  authorize("admin"),
  validate(updateSettingsSchema),
  asyncHandler(async (req, res) => {
    const settings = await Setting.findOneAndUpdate(
      { key: "global" },
      { $set: req.body },
      { new: true, upsert: true }
    );

    await logAudit({
      userId: req.user._id,
      action: "UPDATE_SETTINGS",
      entity: "Setting",
      entityId: settings._id,
      req,
    });

    res.json({ settings });
  })
);

router.get(
  "/audit-logs",
  authorize("admin"),
  asyncHandler(async (req, res) => {
    const limit = Math.min(Number(req.query.limit || 100), 500);
    const logs = await AuditLog.find()
      .populate("userId", "name email role")
      .sort({ timestamp: -1 })
      .limit(limit);
    res.json({ logs });
  })
);

module.exports = router;

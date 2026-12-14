const express = require("express");
const { z } = require("zod");
const ProgressReport = require("../models/ProgressReport");
const Enrollment = require("../models/Enrollment");
const asyncHandler = require("../utils/asyncHandler");
const validate = require("../middleware/validate");
const {
  authenticate,
  authorize,
  getEnrollmentScopeFilter,
  loadAccessibleEnrollment,
} = require("../middleware/auth");
const { ApiError } = require("../utils/apiError");
const { createNotification } = require("../utils/notify");

const router = express.Router();

const createReportSchema = z.object({
  enrollmentId: z.string().min(1),
  weekNo: z.number().int().min(1).max(104),
  periodStart: z.string().optional(),
  periodEnd: z.string().optional(),
  activities: z.string().min(5).max(5000),
  hours: z.number().min(0).max(168),
  learnings: z.string().max(3000).optional(),
  blockers: z.string().max(2000).optional(),
  status: z.enum(["draft", "submitted"]).optional(),
});

const reviewReportSchema = z.object({
  status: z.enum(["approved", "revision_requested"]),
  mentorRemark: z.string().max(2000).optional(),
});

router.use(authenticate);

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const scope = getEnrollmentScopeFilter(req.user);
    const accessibleEnrollments = await Enrollment.find(scope).select("_id");
    const allowedIds = accessibleEnrollments.map((e) => e._id);

    const filter = { enrollmentId: { $in: allowedIds } };
    if (req.query.enrollmentId) {
      await loadAccessibleEnrollment(req.user, req.query.enrollmentId);
      filter.enrollmentId = req.query.enrollmentId;
    }

    const reports = await ProgressReport.find(filter)
      .populate("internId", "name email")
      .sort({ weekNo: -1 });
    res.json({ reports });
  })
);

router.post(
  "/",
  authorize("intern"),
  validate(createReportSchema),
  asyncHandler(async (req, res) => {
    const enrollment = await loadAccessibleEnrollment(req.user, req.body.enrollmentId);

    const report = await ProgressReport.create({
      ...req.body,
      internId: req.user._id,
      status: req.body.status || "submitted",
    });

    if (enrollment.mentorId && report.status === "submitted") {
      await createNotification({
        userId: enrollment.mentorId,
        title: `Week ${report.weekNo} Progress Report`,
        message: `${req.user.name} submitted weekly progress report #${report.weekNo}.`,
        type: "approval",
        link: "/reports",
      });
    }

    res.status(201).json({ report });
  })
);

router.patch(
  "/:id",
  authorize("intern"),
  validate(createReportSchema.partial()),
  asyncHandler(async (req, res) => {
    const report = await ProgressReport.findById(req.params.id);
    if (!report) throw new ApiError(404, "Progress report not found");
    if (String(report.internId) !== String(req.user._id)) {
      throw new ApiError(403, "You can only edit your own progress report");
    }
    if (report.status === "approved") {
      throw new ApiError(400, "Approved reports cannot be edited");
    }

    Object.assign(report, req.body);
    if (!req.body.status) report.status = "submitted";
    await report.save();
    res.json({ report });
  })
);

router.patch(
  "/:id/review",
  authorize("admin", "mentor", "faculty"),
  validate(reviewReportSchema),
  asyncHandler(async (req, res) => {
    const report = await ProgressReport.findById(req.params.id);
    if (!report) throw new ApiError(404, "Progress report not found");

    await loadAccessibleEnrollment(req.user, report.enrollmentId);

    report.status = req.body.status;
    report.mentorRemark = req.body.mentorRemark || "";
    report.reviewedBy = req.user._id;
    report.reviewedAt = new Date();
    await report.save();

    await createNotification({
      userId: report.internId,
      title: `Week ${report.weekNo} Report ${req.body.status.replace("_", " ")}`,
      message:
        req.body.mentorRemark ||
        `Your progress report for week ${report.weekNo} was marked ${req.body.status}.`,
      type: "approval",
      link: "/reports",
    });

    res.json({ report });
  })
);

module.exports = router;

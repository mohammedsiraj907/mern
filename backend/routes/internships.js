const express = require("express");
const { z } = require("zod");
const Internship = require("../models/Internship");
const Application = require("../models/Application");
const Enrollment = require("../models/Enrollment");
const asyncHandler = require("../utils/asyncHandler");
const validate = require("../middleware/validate");
const { authenticate, authorize } = require("../middleware/auth");
const { ApiError } = require("../utils/apiError");
const { logAudit } = require("../utils/audit");
const { createNotification } = require("../utils/notify");

const router = express.Router();

const internshipSchema = z.object({
  companyId: z.string().min(1),
  title: z.string().min(3).max(150),
  description: z.string().min(10),
  requirements: z.array(z.string()).optional(),
  location: z.string().max(120).optional(),
  stipend: z.string().max(80).optional(),
  startDate: z.string(),
  endDate: z.string(),
  status: z.enum(["draft", "open", "closed", "archived"]).optional(),
  capacity: z.number().int().min(1).max(500).optional(),
});

const applySchema = z.object({
  resumeUrl: z.string().url().or(z.literal("")).optional(),
  coverNote: z.string().max(2000).optional(),
});

const reviewApplicationSchema = z.object({
  status: z.enum(["shortlisted", "approved", "rejected"]),
  reviewNote: z.string().max(1000).optional(),
  mentorId: z.string().optional(),
  facultyId: z.string().optional(),
});

router.use(authenticate);

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.user.role === "intern") {
      filter.status = "open";
    } else if (req.user.role === "hr" && req.user.companyId) {
      filter.companyId = req.user.companyId;
    }
    if (req.query.status && req.user.role !== "intern") filter.status = req.query.status;
    if (req.query.companyId) filter.companyId = req.query.companyId;

    const internships = await Internship.find(filter)
      .populate("companyId", "name industry location")
      .sort({ createdAt: -1 });
    res.json({ internships });
  })
);

router.get(
  "/applications/my",
  authorize("intern"),
  asyncHandler(async (req, res) => {
    const applications = await Application.find({ internId: req.user._id })
      .populate({
        path: "internshipId",
        populate: { path: "companyId", select: "name industry" },
      })
      .sort({ createdAt: -1 });
    res.json({ applications });
  })
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const internship = await Internship.findById(req.params.id).populate(
      "companyId",
      "name industry website"
    );
    if (!internship) throw new ApiError(404, "Internship not found");
    res.json({ internship });
  })
);

router.post(
  "/",
  authorize("admin", "hr"),
  validate(internshipSchema),
  asyncHandler(async (req, res) => {
    const companyId =
      req.user.role === "hr" && req.user.companyId ? req.user.companyId : req.body.companyId;

    const status = req.user.role === "admin" ? req.body.status || "open" : "draft";

    const internship = await Internship.create({
      ...req.body,
      companyId,
      status,
      createdBy: req.user._id,
      approvedBy: status === "open" ? req.user._id : null,
    });

    await logAudit({
      userId: req.user._id,
      action: "CREATE_INTERNSHIP",
      entity: "Internship",
      entityId: internship._id,
      req,
    });

    res.status(201).json({ internship });
  })
);

router.patch(
  "/:id",
  authorize("admin", "hr"),
  validate(internshipSchema.partial()),
  asyncHandler(async (req, res) => {
    const existing = await Internship.findById(req.params.id);
    if (!existing) throw new ApiError(404, "Internship not found");

    if (req.user.role === "hr" && String(existing.companyId) !== String(req.user.companyId)) {
      throw new ApiError(403, "HR can only modify postings for their own company");
    }

    const updates = { ...req.body };
    if (updates.status === "open" && req.user.role !== "admin") {
      throw new ApiError(403, "Only admins can approve and open an internship posting");
    }
    if (updates.status === "open" && req.user.role === "admin") {
      updates.approvedBy = req.user._id;
    }

    const internship = await Internship.findByIdAndUpdate(req.params.id, updates, { new: true });
    res.json({ internship });
  })
);

router.post(
  "/:id/apply",
  authorize("intern"),
  validate(applySchema),
  asyncHandler(async (req, res) => {
    const internship = await Internship.findById(req.params.id);
    if (!internship || internship.status !== "open") {
      throw new ApiError(400, "This internship is not open for applications");
    }

    const application = await Application.create({
      internshipId: internship._id,
      internId: req.user._id,
      resumeUrl: req.body.resumeUrl || "",
      coverNote: req.body.coverNote || "",
    });

    await logAudit({
      userId: req.user._id,
      action: "APPLY_INTERNSHIP",
      entity: "Application",
      entityId: application._id,
      req,
    });

    res.status(201).json({ application });
  })
);

router.get(
  "/:id/applications",
  authorize("admin", "hr"),
  asyncHandler(async (req, res) => {
    const internship = await Internship.findById(req.params.id);
    if (!internship) throw new ApiError(404, "Internship not found");

    if (req.user.role === "hr" && String(internship.companyId) !== String(req.user.companyId)) {
      throw new ApiError(403, "Forbidden for another company's internship");
    }

    const applications = await Application.find({ internshipId: internship._id })
      .populate("internId", "name email department phone")
      .sort({ createdAt: -1 });

    res.json({ applications });
  })
);

router.patch(
  "/applications/:appId/review",
  authorize("admin", "hr"),
  validate(reviewApplicationSchema),
  asyncHandler(async (req, res) => {
    const application = await Application.findById(req.params.appId).populate("internshipId");
    if (!application) throw new ApiError(404, "Application not found");

    const internship = application.internshipId;
    if (req.user.role === "hr" && String(internship.companyId) !== String(req.user.companyId)) {
      throw new ApiError(403, "Forbidden for another company's application");
    }

    application.status = req.body.status;
    application.reviewNote = req.body.reviewNote || "";
    application.reviewedBy = req.user._id;
    application.reviewedAt = new Date();
    await application.save();

    let enrollment = null;
    if (req.body.status === "approved") {
      enrollment = await Enrollment.findOne({
        internId: application.internId,
        internshipId: internship._id,
      });

      if (!enrollment) {
        enrollment = await Enrollment.create({
          internId: application.internId,
          internshipId: internship._id,
          companyId: internship.companyId,
          mentorId: req.body.mentorId || null,
          facultyId: req.body.facultyId || null,
          startDate: internship.startDate,
          endDate: internship.endDate,
          status: "pending_onboarding",
        });
      }
    }

    await createNotification({
      userId: application.internId,
      title: `Application ${req.body.status}`,
      message: `Your application for "${internship.title}" has been ${req.body.status}.`,
      type: "approval",
      link: "/enrollments",
    });

    await logAudit({
      userId: req.user._id,
      action: "REVIEW_APPLICATION",
      entity: "Application",
      entityId: application._id,
      metadata: { status: req.body.status },
      req,
    });

    res.json({ application, enrollment });
  })
);

module.exports = router;

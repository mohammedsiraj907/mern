const express = require("express");
const { z } = require("zod");
const Enrollment = require("../models/Enrollment");
const Internship = require("../models/Internship");
const asyncHandler = require("../utils/asyncHandler");
const validate = require("../middleware/validate");
const {
  authenticate,
  authorize,
  getEnrollmentScopeFilter,
  loadAccessibleEnrollment,
} = require("../middleware/auth");
const { ApiError } = require("../utils/apiError");
const { logAudit } = require("../utils/audit");
const { createNotification } = require("../utils/notify");

const router = express.Router();

const createEnrollmentSchema = z.object({
  internId: z.string().min(1),
  internshipId: z.string().min(1),
  mentorId: z.string().nullable().optional(),
  facultyId: z.string().nullable().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

const assignSchema = z.object({
  mentorId: z.string().nullable().optional(),
  facultyId: z.string().nullable().optional(),
});

const onboardingSchema = z.object({
  offerLetterUrl: z.string().url().or(z.literal("")).optional(),
  documentsVerified: z.boolean().optional(),
  checklist: z
    .array(
      z.object({
        _id: z.string().optional(),
        item: z.string().min(1),
        completed: z.boolean(),
      })
    )
    .optional(),
});

const statusSchema = z.object({
  status: z.enum(["pending_onboarding", "active", "completed", "terminated"]),
});

router.use(authenticate);

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const scope = getEnrollmentScopeFilter(req.user);
    if (req.query.status) scope.status = req.query.status;

    const enrollments = await Enrollment.find(scope)
      .populate("internId", "name email department phone")
      .populate("mentorId", "name email")
      .populate("facultyId", "name email department")
      .populate("companyId", "name industry")
      .populate("internshipId", "title startDate endDate")
      .sort({ createdAt: -1 });

    res.json({ enrollments });
  })
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    await loadAccessibleEnrollment(req.user, req.params.id);
    const enrollment = await Enrollment.findById(req.params.id)
      .populate("internId", "name email department phone")
      .populate("mentorId", "name email")
      .populate("facultyId", "name email department")
      .populate("companyId", "name industry contactEmail")
      .populate("internshipId", "title description startDate endDate");

    res.json({ enrollment });
  })
);

router.post(
  "/",
  authorize("admin"),
  validate(createEnrollmentSchema),
  asyncHandler(async (req, res) => {
    const internship = await Internship.findById(req.body.internshipId);
    if (!internship) throw new ApiError(404, "Internship not found");

    const enrollment = await Enrollment.create({
      internId: req.body.internId,
      internshipId: internship._id,
      companyId: internship.companyId,
      mentorId: req.body.mentorId || null,
      facultyId: req.body.facultyId || null,
      startDate: req.body.startDate || internship.startDate,
      endDate: req.body.endDate || internship.endDate,
    });

    await logAudit({
      userId: req.user._id,
      action: "CREATE_ENROLLMENT",
      entity: "Enrollment",
      entityId: enrollment._id,
      req,
    });

    res.status(201).json({ enrollment });
  })
);

router.patch(
  "/:id/assign",
  authorize("admin"),
  validate(assignSchema),
  asyncHandler(async (req, res) => {
    const enrollment = await Enrollment.findById(req.params.id);
    if (!enrollment) throw new ApiError(404, "Enrollment not found");

    if (req.body.mentorId !== undefined) enrollment.mentorId = req.body.mentorId;
    if (req.body.facultyId !== undefined) enrollment.facultyId = req.body.facultyId;
    await enrollment.save();

    if (enrollment.mentorId) {
      await createNotification({
        userId: enrollment.mentorId,
        title: "New Intern Assigned",
        message: "You have been assigned as a mentor for an internship enrollment.",
        type: "onboarding",
        link: "/enrollments",
      });
    }
    if (enrollment.facultyId) {
      await createNotification({
        userId: enrollment.facultyId,
        title: "New Faculty Assignment",
        message: "You have been assigned as faculty guide for an intern.",
        type: "onboarding",
        link: "/enrollments",
      });
    }

    await logAudit({
      userId: req.user._id,
      action: "ASSIGN_MENTOR_FACULTY",
      entity: "Enrollment",
      entityId: enrollment._id,
      metadata: req.body,
      req,
    });

    res.json({ enrollment });
  })
);

router.patch(
  "/:id/onboarding",
  validate(onboardingSchema),
  asyncHandler(async (req, res) => {
    const enrollment = await loadAccessibleEnrollment(req.user, req.params.id);

    if (!["admin", "hr", "intern"].includes(req.user.role)) {
      throw new ApiError(403, "Only intern, HR, or admin can update onboarding");
    }

    if (req.body.offerLetterUrl !== undefined) {
      enrollment.onboarding.offerLetterUrl = req.body.offerLetterUrl;
    }

    if (req.body.checklist !== undefined) {
      enrollment.onboarding.checklist = req.body.checklist.map((entry) => ({
        item: entry.item,
        completed: entry.completed,
        completedAt: entry.completed ? new Date() : null,
      }));
    }

    if (req.body.documentsVerified !== undefined) {
      if (!["admin", "hr"].includes(req.user.role)) {
        throw new ApiError(403, "Only admin or HR can verify onboarding documents");
      }
      enrollment.onboarding.documentsVerified = req.body.documentsVerified;
      enrollment.onboarding.verifiedBy = req.body.documentsVerified ? req.user._id : null;
      enrollment.onboarding.verifiedAt = req.body.documentsVerified ? new Date() : null;

      if (req.body.documentsVerified && enrollment.status === "pending_onboarding") {
        enrollment.status = "active";
      }

      await createNotification({
        userId: enrollment.internId,
        title: "Onboarding Verification Updated",
        message: req.body.documentsVerified
          ? "Your onboarding documents are verified and your internship is now active."
          : "Your onboarding documents require attention.",
        type: "onboarding",
        link: "/enrollments",
      });
    }

    await enrollment.save();
    res.json({ enrollment });
  })
);

router.patch(
  "/:id/status",
  authorize("admin"),
  validate(statusSchema),
  asyncHandler(async (req, res) => {
    const enrollment = await Enrollment.findByIdAndUpdate(
      req.params.id,
      { status: req.body.status },
      { new: true }
    );
    if (!enrollment) throw new ApiError(404, "Enrollment not found");
    res.json({ enrollment });
  })
);

module.exports = router;

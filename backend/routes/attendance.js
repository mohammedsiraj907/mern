const express = require("express");
const { z } = require("zod");
const Attendance = require("../models/Attendance");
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
const { calculateAttendanceStats } = require("../utils/scoring");
const { createNotification } = require("../utils/notify");

const router = express.Router();

const checkInSchema = z.object({
  enrollmentId: z.string().min(1),
  notes: z.string().max(500).optional(),
});

const checkOutSchema = z.object({
  enrollmentId: z.string().min(1),
});

const leaveSchema = z.object({
  enrollmentId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  leaveReason: z.string().min(3).max(500),
});

const leaveReviewSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
});

const todayIsoDate = () => new Date().toISOString().slice(0, 10);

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
    if (req.query.status) filter.status = req.query.status;
    if (req.query.leaveStatus) filter.leaveStatus = req.query.leaveStatus;

    const records = await Attendance.find(filter)
      .populate("internId", "name email")
      .sort({ date: -1 });
    res.json({ records });
  })
);

router.get(
  "/summary/:enrollmentId",
  asyncHandler(async (req, res) => {
    await loadAccessibleEnrollment(req.user, req.params.enrollmentId);
    const records = await Attendance.find({ enrollmentId: req.params.enrollmentId });
    const summary = calculateAttendanceStats(records);
    res.json({ summary });
  })
);

router.post(
  "/check-in",
  authorize("intern"),
  validate(checkInSchema),
  asyncHandler(async (req, res) => {
    const enrollment = await loadAccessibleEnrollment(req.user, req.body.enrollmentId);
    const date = todayIsoDate();

    const existing = await Attendance.findOne({ internId: req.user._id, date });
    if (existing) {
      throw new ApiError(409, "Attendance already logged for today");
    }

    const now = new Date();
    // Flag check-ins after 10:00 UTC (configurable heuristic) as late
    const isLate = now.getUTCHours() > 10 || (now.getUTCHours() === 10 && now.getUTCMinutes() > 15);

    const record = await Attendance.create({
      enrollmentId: enrollment._id,
      internId: req.user._id,
      date,
      checkIn: now,
      status: isLate ? "late" : "present",
      notes: req.body.notes || "",
    });

    res.status(201).json({ record });
  })
);

router.post(
  "/check-out",
  authorize("intern"),
  validate(checkOutSchema),
  asyncHandler(async (req, res) => {
    await loadAccessibleEnrollment(req.user, req.body.enrollmentId);
    const date = todayIsoDate();

    const record = await Attendance.findOne({ internId: req.user._id, date });
    if (!record || !record.checkIn) {
      throw new ApiError(400, "No check-in found for today");
    }
    if (record.checkOut) {
      throw new ApiError(409, "Already checked out for today");
    }

    const now = new Date();
    const hoursWorked = (now.getTime() - record.checkIn.getTime()) / (1000 * 60 * 60);
    record.checkOut = now;
    if (hoursWorked < 4 && record.status !== "leave") {
      record.status = "half_day";
    }
    await record.save();

    res.json({ record });
  })
);

router.post(
  "/leave",
  authorize("intern"),
  validate(leaveSchema),
  asyncHandler(async (req, res) => {
    const enrollment = await loadAccessibleEnrollment(req.user, req.body.enrollmentId);
    const existing = await Attendance.findOne({
      internId: req.user._id,
      date: req.body.date,
    });
    if (existing) {
      throw new ApiError(409, "An attendance or leave entry already exists for this date");
    }

    const record = await Attendance.create({
      enrollmentId: enrollment._id,
      internId: req.user._id,
      date: req.body.date,
      status: "leave",
      leaveReason: req.body.leaveReason,
      leaveStatus: "pending",
    });

    if (enrollment.mentorId) {
      await createNotification({
        userId: enrollment.mentorId,
        title: "Leave Request Submitted",
        message: `${req.user.name} requested leave for ${req.body.date}.`,
        type: "approval",
        link: "/attendance",
      });
    }

    res.status(201).json({ record });
  })
);

router.patch(
  "/:id/leave-review",
  authorize("admin", "mentor"),
  validate(leaveReviewSchema),
  asyncHandler(async (req, res) => {
    const record = await Attendance.findById(req.params.id);
    if (!record) throw new ApiError(404, "Attendance record not found");

    await loadAccessibleEnrollment(req.user, record.enrollmentId);
    record.leaveStatus = req.body.decision;
    record.approvedBy = req.user._id;
    if (req.body.decision === "rejected") {
      record.status = "absent";
    }
    await record.save();

    await createNotification({
      userId: record.internId,
      title: `Leave ${req.body.decision}`,
      message: `Your leave request for ${record.date} was ${req.body.decision}.`,
      type: "approval",
      link: "/attendance",
    });

    res.json({ record });
  })
);

module.exports = router;

const express = require("express");
const { z } = require("zod");
const Feedback = require("../models/Feedback");
const Enrollment = require("../models/Enrollment");
const asyncHandler = require("../utils/asyncHandler");
const validate = require("../middleware/validate");
const {
  authenticate,
  getEnrollmentScopeFilter,
  loadAccessibleEnrollment,
} = require("../middleware/auth");
const { ApiError } = require("../utils/apiError");
const { createNotification } = require("../utils/notify");

const router = express.Router();

const createFeedbackSchema = z.object({
  enrollmentId: z.string().min(1),
  taskId: z.string().nullable().optional(),
  toUserId: z.string().nullable().optional(),
  type: z.enum([
    "mentor_to_intern",
    "intern_to_mentor",
    "intern_to_company",
    "faculty_remark",
    "program_feedback",
  ]),
  rating: z.number().int().min(1).max(5).default(5),
  comment: z.string().min(2).max(3000),
  isAnonymous: z.boolean().optional(),
});

const replySchema = z.object({
  message: z.string().min(1).max(2000),
});

const sanitizeFeedback = (doc) => {
  const obj = typeof doc.toObject === "function" ? doc.toObject() : { ...doc };
  if (obj.isAnonymous) {
    obj.fromUserId = null;
    obj.author = { name: "Anonymous", role: "hidden" };
  }
  return obj;
};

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
    if (req.query.type) filter.type = req.query.type;

    const items = await Feedback.find(filter)
      .populate("fromUserId", "name role")
      .populate("toUserId", "name role")
      .sort({ createdAt: -1 });

    res.json({ feedback: items.map(sanitizeFeedback) });
  })
);

router.get(
  "/360/:enrollmentId",
  asyncHandler(async (req, res) => {
    await loadAccessibleEnrollment(req.user, req.params.enrollmentId);
    const items = await Feedback.find({ enrollmentId: req.params.enrollmentId })
      .populate("fromUserId", "name role")
      .populate("toUserId", "name role")
      .sort({ createdAt: -1 });

    const sanitized = items.map(sanitizeFeedback);
    const grouped = {
      mentor_to_intern: [],
      intern_to_mentor: [],
      intern_to_company: [],
      faculty_remark: [],
      program_feedback: [],
    };

    for (const item of sanitized) {
      if (grouped[item.type]) grouped[item.type].push(item);
    }

    const avgRating =
      sanitized.length > 0
        ? Math.round(
            (sanitized.reduce((acc, item) => acc + (item.rating || 0), 0) / sanitized.length) * 100
          ) / 100
        : 0;

    res.json({
      enrollmentId: req.params.enrollmentId,
      averageRating: avgRating,
      totalCount: sanitized.length,
      grouped,
    });
  })
);

router.post(
  "/",
  validate(createFeedbackSchema),
  asyncHandler(async (req, res) => {
    const enrollment = await loadAccessibleEnrollment(req.user, req.body.enrollmentId);

    const { type } = req.body;
    if (type === "mentor_to_intern" && !["mentor", "admin"].includes(req.user.role)) {
      throw new ApiError(403, "Only mentors or admins can submit mentor_to_intern feedback");
    }
    if (type === "faculty_remark" && !["faculty", "admin"].includes(req.user.role)) {
      throw new ApiError(403, "Only faculty or admins can submit faculty remarks");
    }
    if (
      ["intern_to_mentor", "intern_to_company", "program_feedback"].includes(type) &&
      req.user.role !== "intern"
    ) {
      throw new ApiError(403, "Only interns can submit this feedback type");
    }

    const isAnonymous = Boolean(req.body.isAnonymous) && req.user.role === "intern";

    // Resolve recipient automatically when omitted
    let toUserId = req.body.toUserId || null;
    if (!toUserId) {
      if (type === "mentor_to_intern" || type === "faculty_remark") toUserId = enrollment.internId;
      if (type === "intern_to_mentor") toUserId = enrollment.mentorId;
    }

    const doc = await Feedback.create({
      // Strip fromUserId completely when anonymous
      fromUserId: isAnonymous ? null : req.user._id,
      toUserId,
      enrollmentId: enrollment._id,
      taskId: req.body.taskId || null,
      type,
      rating: req.body.rating,
      comment: req.body.comment,
      isAnonymous,
    });

    if (toUserId) {
      await createNotification({
        userId: toUserId,
        title: "New Feedback Received",
        message: isAnonymous
          ? `You received anonymous ${type.replace(/_/g, " ")}.`
          : `${req.user.name} left ${type.replace(/_/g, " ")}.`,
        type: "feedback",
        link: "/feedback",
      });
    }

    const populated = await Feedback.findById(doc._id)
      .populate("fromUserId", "name role")
      .populate("toUserId", "name role");

    res.status(201).json({ feedback: sanitizeFeedback(populated) });
  })
);

router.post(
  "/:id/reply",
  validate(replySchema),
  asyncHandler(async (req, res) => {
    const item = await Feedback.findById(req.params.id);
    if (!item) throw new ApiError(404, "Feedback not found");

    await loadAccessibleEnrollment(req.user, item.enrollmentId);

    item.replies.push({
      authorId: req.user._id,
      authorName: req.user.name,
      authorRole: req.user.role,
      message: req.body.message,
      createdAt: new Date(),
    });
    await item.save();

    res.json({ feedback: sanitizeFeedback(item) });
  })
);

router.patch(
  "/:id/acknowledge",
  asyncHandler(async (req, res) => {
    const item = await Feedback.findById(req.params.id);
    if (!item) throw new ApiError(404, "Feedback not found");

    const enrollment = await loadAccessibleEnrollment(req.user, item.enrollmentId);
    if (String(enrollment.internId) !== String(req.user._id)) {
      throw new ApiError(403, "Only the enrolled intern can acknowledge feedback");
    }

    item.acknowledgedByIntern = true;
    item.acknowledgedAt = new Date();
    await item.save();

    res.json({ feedback: sanitizeFeedback(item) });
  })
);

module.exports = router;

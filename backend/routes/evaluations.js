const express = require("express");
const { z } = require("zod");
const Evaluation = require("../models/Evaluation");
const Enrollment = require("../models/Enrollment");
const Rubric = require("../models/Rubric");
const Setting = require("../models/Setting");
const asyncHandler = require("../utils/asyncHandler");
const validate = require("../middleware/validate");
const {
  authenticate,
  authorize,
  getEnrollmentScopeFilter,
  loadAccessibleEnrollment,
} = require("../middleware/auth");
const { ApiError } = require("../utils/apiError");
const { calculateWeightedScore, resolveGrade, DEFAULT_GRADING_SCALE } = require("../utils/scoring");
const { createNotification } = require("../utils/notify");

const router = express.Router();

const createEvalSchema = z.object({
  enrollmentId: z.string().min(1),
  type: z.enum(["monthly", "mid_term", "final", "self_assessment"]),
  rubricId: z.string().min(1),
  scores: z
    .array(
      z.object({
        criterionName: z.string().min(1),
        score: z.number().min(0),
        comment: z.string().max(1000).optional(),
      })
    )
    .min(1),
  remarks: z.string().max(3000).optional(),
  status: z.enum(["draft", "submitted"]).optional(),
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
    if (req.query.type) filter.type = req.query.type;

    const evaluations = await Evaluation.find(filter)
      .populate("evaluatorId", "name role")
      .populate("rubricId", "name criteria")
      .sort({ createdAt: -1 });
    res.json({ evaluations });
  })
);

router.post(
  "/",
  authorize("admin", "mentor", "faculty", "intern"),
  validate(createEvalSchema),
  asyncHandler(async (req, res) => {
    const enrollment = await loadAccessibleEnrollment(req.user, req.body.enrollmentId);

    if (req.user.role === "intern" && req.body.type !== "self_assessment") {
      throw new ApiError(403, "Interns can only submit self_assessment evaluations");
    }
    if (req.user.role !== "intern" && req.body.type === "self_assessment") {
      throw new ApiError(403, "Only interns can submit self_assessment evaluations");
    }

    const rubric = await Rubric.findById(req.body.rubricId);
    if (!rubric) throw new ApiError(404, "Rubric not found");

    const settings = await Setting.findOne({ key: "global" });
    const gradingScale = settings?.gradingScale || DEFAULT_GRADING_SCALE;

    let computed;
    try {
      computed = calculateWeightedScore(rubric.criteria, req.body.scores);
    } catch (err) {
      throw new ApiError(400, err.message);
    }

    const grade = resolveGrade(computed.totalScore, gradingScale);

    const evaluation = await Evaluation.create({
      enrollmentId: enrollment._id,
      evaluatorId: req.user._id,
      evaluatorRole: req.user.role,
      type: req.body.type,
      rubricId: rubric._id,
      scores: computed.normalizedEntries,
      totalScore: computed.totalScore,
      grade,
      remarks: req.body.remarks || "",
      status: req.body.status || "submitted",
    });

    if (req.user.role !== "intern") {
      await createNotification({
        userId: enrollment.internId,
        title: `${req.body.type.replace("_", " ")} Evaluation Posted`,
        message: `Your ${req.body.type.replace("_", " ")} evaluation score is ${computed.totalScore}% (${grade}).`,
        type: "evaluation",
        link: "/evaluations",
      });
    }

    res.status(201).json({ evaluation });
  })
);

router.patch(
  "/:id/finalize",
  authorize("admin", "mentor", "faculty"),
  asyncHandler(async (req, res) => {
    const evaluation = await Evaluation.findById(req.params.id);
    if (!evaluation) throw new ApiError(404, "Evaluation not found");

    await loadAccessibleEnrollment(req.user, evaluation.enrollmentId);
    evaluation.status = "finalized";
    evaluation.finalizedAt = new Date();
    await evaluation.save();

    res.json({ evaluation });
  })
);

module.exports = router;

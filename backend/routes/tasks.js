const express = require("express");
const { z } = require("zod");
const Task = require("../models/Task");
const Submission = require("../models/Submission");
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

const createTaskSchema = z.object({
  enrollmentId: z.string().min(1),
  title: z.string().min(2).max(180),
  description: z.string().max(4000).optional(),
  dueDate: z.string(),
  priority: z.enum(["low", "medium", "high", "urgent"]).optional(),
  attachments: z
    .array(z.object({ name: z.string().min(1), url: z.string().url() }))
    .optional(),
});

const updateTaskSchema = z.object({
  title: z.string().min(2).max(180).optional(),
  description: z.string().max(4000).optional(),
  dueDate: z.string().optional(),
  priority: z.enum(["low", "medium", "high", "urgent"]).optional(),
  status: z.enum(["todo", "in_progress", "submitted", "reviewed"]).optional(),
});

const submitTaskSchema = z.object({
  fileUrls: z.array(z.object({ name: z.string().min(1), url: z.string().url() })).optional(),
  links: z.array(z.string().url()).optional(),
  notes: z.string().max(3000).optional(),
});

const reviewSubmissionSchema = z.object({
  mentorRating: z.number().int().min(1).max(5),
  mentorComment: z.string().max(2000).optional(),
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
    if (req.query.status) filter.status = req.query.status;

    const tasks = await Task.find(filter)
      .populate("assignedBy", "name email")
      .sort({ dueDate: 1 });

    const taskIds = tasks.map((t) => t._id);
    const submissions = await Submission.find({ taskId: { $in: taskIds } }).sort({
      submittedAt: -1,
    });

    const subByTask = new Map();
    for (const sub of submissions) {
      const key = String(sub.taskId);
      if (!subByTask.has(key)) subByTask.set(key, []);
      subByTask.get(key).push(sub);
    }

    const enriched = tasks.map((task) => ({
      ...task.toObject(),
      submissions: subByTask.get(String(task._id)) || [],
    }));

    res.json({ tasks: enriched });
  })
);

router.post(
  "/",
  authorize("admin", "mentor"),
  validate(createTaskSchema),
  asyncHandler(async (req, res) => {
    const enrollment = await loadAccessibleEnrollment(req.user, req.body.enrollmentId);
    const task = await Task.create({
      ...req.body,
      assignedBy: req.user._id,
    });

    await createNotification({
      userId: enrollment.internId,
      title: "New Task Assigned",
      message: `Task "${task.title}" is due on ${new Date(task.dueDate).toISOString().slice(0, 10)}.`,
      type: "deadline",
      link: "/tasks",
    });

    res.status(201).json({ task });
  })
);

router.patch(
  "/:id",
  validate(updateTaskSchema),
  asyncHandler(async (req, res) => {
    const task = await Task.findById(req.params.id);
    if (!task) throw new ApiError(404, "Task not found");

    await loadAccessibleEnrollment(req.user, task.enrollmentId);

    if (req.user.role === "intern") {
      // Interns can only transition todo <-> in_progress directly
      const allowedStatus = ["todo", "in_progress"];
      if (!req.body.status || !allowedStatus.includes(req.body.status)) {
        throw new ApiError(403, "Interns can only update task status to todo or in_progress");
      }
      task.status = req.body.status;
    } else if (["admin", "mentor"].includes(req.user.role)) {
      Object.assign(task, req.body);
    } else {
      throw new ApiError(403, "Insufficient permissions to update task");
    }

    await task.save();
    res.json({ task });
  })
);

router.delete(
  "/:id",
  authorize("admin", "mentor"),
  asyncHandler(async (req, res) => {
    const task = await Task.findById(req.params.id);
    if (!task) throw new ApiError(404, "Task not found");
    await loadAccessibleEnrollment(req.user, task.enrollmentId);

    await Submission.deleteMany({ taskId: task._id });
    await task.deleteOne();
    res.json({ message: "Task deleted" });
  })
);

router.post(
  "/:id/submit",
  authorize("intern"),
  validate(submitTaskSchema),
  asyncHandler(async (req, res) => {
    const task = await Task.findById(req.params.id);
    if (!task) throw new ApiError(404, "Task not found");

    const enrollment = await loadAccessibleEnrollment(req.user, task.enrollmentId);

    const submission = await Submission.create({
      taskId: task._id,
      enrollmentId: enrollment._id,
      internId: req.user._id,
      fileUrls: req.body.fileUrls || [],
      links: req.body.links || [],
      notes: req.body.notes || "",
      submittedAt: new Date(),
    });

    task.status = "submitted";
    await task.save();

    if (enrollment.mentorId) {
      await createNotification({
        userId: enrollment.mentorId,
        title: "Task Submission Received",
        message: `${req.user.name} submitted work for "${task.title}".`,
        type: "approval",
        link: "/tasks",
      });
    }

    res.status(201).json({ submission, task });
  })
);

router.patch(
  "/submissions/:subId/review",
  authorize("admin", "mentor"),
  validate(reviewSubmissionSchema),
  asyncHandler(async (req, res) => {
    const submission = await Submission.findById(req.params.subId);
    if (!submission) throw new ApiError(404, "Submission not found");

    await loadAccessibleEnrollment(req.user, submission.enrollmentId);

    submission.mentorRating = req.body.mentorRating;
    submission.mentorComment = req.body.mentorComment || "";
    submission.reviewedBy = req.user._id;
    submission.reviewedAt = new Date();
    await submission.save();

    await Task.findByIdAndUpdate(submission.taskId, { status: "reviewed" });

    await createNotification({
      userId: submission.internId,
      title: "Task Reviewed",
      message: `Your submission received a ${req.body.mentorRating}/5 rating.`,
      type: "feedback",
      link: "/tasks",
    });

    res.json({ submission });
  })
);

module.exports = router;

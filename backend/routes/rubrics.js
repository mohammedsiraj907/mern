const express = require("express");
const { z } = require("zod");
const Rubric = require("../models/Rubric");
const asyncHandler = require("../utils/asyncHandler");
const validate = require("../middleware/validate");
const { authenticate, authorize } = require("../middleware/auth");
const { ApiError } = require("../utils/apiError");

const router = express.Router();

const rubricSchema = z.object({
  name: z.string().min(2).max(120),
  description: z.string().max(500).optional(),
  academicTerm: z.string().max(50).optional(),
  isDefault: z.boolean().optional(),
  criteria: z
    .array(
      z.object({
        name: z.string().min(1).max(100),
        description: z.string().max(300).optional(),
        weight: z.number().min(1).max(100),
        maxScore: z.number().min(1).max(100).default(10),
      })
    )
    .min(1),
});

router.use(authenticate);

router.get(
  "/",
  asyncHandler(async (_req, res) => {
    const rubrics = await Rubric.find().sort({ isDefault: -1, createdAt: -1 });
    res.json({ rubrics });
  })
);

router.post(
  "/",
  authorize("admin"),
  validate(rubricSchema),
  asyncHandler(async (req, res) => {
    if (req.body.isDefault) {
      await Rubric.updateMany({}, { isDefault: false });
    }
    const rubric = await Rubric.create({ ...req.body, createdBy: req.user._id });
    res.status(201).json({ rubric });
  })
);

router.patch(
  "/:id",
  authorize("admin"),
  validate(rubricSchema.partial()),
  asyncHandler(async (req, res) => {
    if (req.body.isDefault) {
      await Rubric.updateMany({ _id: { $ne: req.params.id } }, { isDefault: false });
    }
    const rubric = await Rubric.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!rubric) throw new ApiError(404, "Rubric not found");
    res.json({ rubric });
  })
);

router.delete(
  "/:id",
  authorize("admin"),
  asyncHandler(async (req, res) => {
    const rubric = await Rubric.findByIdAndDelete(req.params.id);
    if (!rubric) throw new ApiError(404, "Rubric not found");
    res.json({ message: "Rubric deleted" });
  })
);

module.exports = router;

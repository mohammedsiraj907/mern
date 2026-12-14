const express = require("express");
const { z } = require("zod");
const Company = require("../models/Company");
const asyncHandler = require("../utils/asyncHandler");
const validate = require("../middleware/validate");
const { authenticate, authorize } = require("../middleware/auth");
const { ApiError } = require("../utils/apiError");
const { logAudit } = require("../utils/audit");

const router = express.Router();

const companySchema = z.object({
  name: z.string().min(2).max(150),
  contactName: z.string().max(100).optional(),
  contactEmail: z.string().email().or(z.literal("")).optional(),
  contactPhone: z.string().max(30).optional(),
  address: z.string().max(250).optional(),
  industry: z.string().max(100).optional(),
  website: z.string().max(200).optional(),
  isVerified: z.boolean().optional(),
});

router.use(authenticate);

router.get(
  "/",
  asyncHandler(async (_req, res) => {
    const companies = await Company.find().sort({ name: 1 });
    res.json({ companies });
  })
);

router.post(
  "/",
  authorize("admin", "hr"),
  validate(companySchema),
  asyncHandler(async (req, res) => {
    const company = await Company.create({
      ...req.body,
      isVerified: req.user.role === "admin" ? Boolean(req.body.isVerified) : false,
      createdBy: req.user._id,
    });

    await logAudit({
      userId: req.user._id,
      action: "CREATE_COMPANY",
      entity: "Company",
      entityId: company._id,
      req,
    });

    res.status(201).json({ company });
  })
);

router.patch(
  "/:id",
  authorize("admin", "hr"),
  validate(companySchema.partial()),
  asyncHandler(async (req, res) => {
    if (req.user.role === "hr" && String(req.user.companyId) !== String(req.params.id)) {
      throw new ApiError(403, "HR can only update their assigned company");
    }

    const payload = { ...req.body };
    if (req.user.role !== "admin") delete payload.isVerified;

    const company = await Company.findByIdAndUpdate(req.params.id, payload, { new: true });
    if (!company) throw new ApiError(404, "Company not found");

    res.json({ company });
  })
);

router.delete(
  "/:id",
  authorize("admin"),
  asyncHandler(async (req, res) => {
    const company = await Company.findByIdAndDelete(req.params.id);
    if (!company) throw new ApiError(404, "Company not found");
    res.json({ message: "Company deleted" });
  })
);

module.exports = router;

const crypto = require("crypto");
const express = require("express");
const Certificate = require("../models/Certificate");
const Enrollment = require("../models/Enrollment");
const Attendance = require("../models/Attendance");
const Evaluation = require("../models/Evaluation");
const Setting = require("../models/Setting");
const asyncHandler = require("../utils/asyncHandler");
const {
  authenticate,
  authorize,
  getEnrollmentScopeFilter,
  loadAccessibleEnrollment,
} = require("../middleware/auth");
const { ApiError } = require("../utils/apiError");
const {
  calculateAttendanceStats,
  checkCertificateEligibility,
  resolveGrade,
  DEFAULT_GRADING_SCALE,
} = require("../utils/scoring");
const { buildCertificatePdfBuffer, uploadPdfBufferToCloudinary } = require("../utils/pdf");
const { createNotification } = require("../utils/notify");
const { logAudit } = require("../utils/audit");

const router = express.Router();

const computeEnrollmentEligibility = async (enrollmentId) => {
  const [records, evaluations, settings] = await Promise.all([
    Attendance.find({ enrollmentId }),
    Evaluation.find({ enrollmentId, type: "final" }).sort({ createdAt: -1 }),
    Setting.findOne({ key: "global" }),
  ]);

  const att = calculateAttendanceStats(records);
  const finalEval = evaluations[0];
  const minAttendancePercent = settings?.minAttendancePercent ?? 75;
  const minPassingScore = settings?.minPassingScore ?? 50;
  const gradingScale = settings?.gradingScale || DEFAULT_GRADING_SCALE;

  const finalScore = finalEval ? finalEval.totalScore : 0;
  const grade = finalEval ? finalEval.grade : resolveGrade(finalScore, gradingScale);

  const eligibility = checkCertificateEligibility({
    attendancePercent: att.attendancePercent,
    finalScore,
    hasFinalEvaluation: Boolean(finalEval && finalEval.status === "finalized"),
    minAttendancePercent,
    minPassingScore,
  });

  return { ...eligibility, grade };
};

// Public verification endpoint for employers/institutions
router.get(
  "/verify/:certId",
  asyncHandler(async (req, res) => {
    const cert = await Certificate.findOne({ certId: req.params.certId })
      .populate("internId", "name department")
      .populate({
        path: "enrollmentId",
        populate: [
          { path: "companyId", select: "name" },
          { path: "internshipId", select: "title startDate endDate" },
        ],
      });

    if (!cert || cert.status === "revoked") {
      throw new ApiError(404, "Certificate not found or revoked");
    }

    res.json({
      valid: true,
      certificate: {
        certId: cert.certId,
        internName: cert.internId?.name,
        department: cert.internId?.department,
        company: cert.enrollmentId?.companyId?.name,
        internshipTitle: cert.enrollmentId?.internshipId?.title,
        finalScore: cert.finalScore,
        grade: cert.grade,
        attendancePercent: cert.attendancePercent,
        issuedAt: cert.issuedAt,
      },
    });
  })
);

router.use(authenticate);

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const scope = getEnrollmentScopeFilter(req.user);
    const accessibleEnrollments = await Enrollment.find(scope).select("_id");
    const allowedIds = accessibleEnrollments.map((e) => e._id);

    const certificates = await Certificate.find({ enrollmentId: { $in: allowedIds } })
      .populate("internId", "name email department")
      .populate({
        path: "enrollmentId",
        populate: [
          { path: "companyId", select: "name" },
          { path: "internshipId", select: "title" },
        ],
      })
      .sort({ issuedAt: -1 });

    res.json({ certificates });
  })
);

router.get(
  "/eligibility/:enrollmentId",
  asyncHandler(async (req, res) => {
    await loadAccessibleEnrollment(req.user, req.params.enrollmentId);
    const result = await computeEnrollmentEligibility(req.params.enrollmentId);
    res.json(result);
  })
);

router.post(
  "/generate/:enrollmentId",
  authorize("admin"),
  asyncHandler(async (req, res) => {
    const enrollment = await Enrollment.findById(req.params.enrollmentId)
      .populate("internId", "name email")
      .populate("companyId", "name")
      .populate("internshipId", "title");

    if (!enrollment) throw new ApiError(404, "Enrollment not found");

    const existing = await Certificate.findOne({ enrollmentId: enrollment._id });
    if (existing) {
      return res.json({ certificate: existing });
    }

    const eligibility = await computeEnrollmentEligibility(enrollment._id);
    if (!eligibility.eligible) {
      throw new ApiError(400, "Intern is not eligible for a certificate", eligibility.reasons);
    }

    const certId = `CERT-${new Date().getFullYear()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    const verificationCode = crypto.randomBytes(6).toString("hex").toUpperCase();
    const issuedAt = new Date();

    const pdfBuffer = await buildCertificatePdfBuffer({
      certId,
      verificationCode,
      internName: enrollment.internId.name,
      internshipTitle: enrollment.internshipId.title,
      companyName: enrollment.companyId.name,
      startDate: enrollment.startDate,
      endDate: enrollment.endDate,
      finalScore: eligibility.finalScore,
      grade: eligibility.grade,
      attendancePercent: eligibility.attendancePercent,
      issuedAt,
    });

    const cloudUrl = await uploadPdfBufferToCloudinary(pdfBuffer, certId).catch(() => "");

    const certificate = await Certificate.create({
      enrollmentId: enrollment._id,
      internId: enrollment.internId._id,
      certId,
      verificationCode,
      attendancePercent: eligibility.attendancePercent,
      finalScore: eligibility.finalScore,
      grade: eligibility.grade,
      issuedAt,
      issuedBy: req.user._id,
      pdfUrl: cloudUrl || `/api/certificates/${certId}/pdf`,
    });

    enrollment.status = "completed";
    await enrollment.save();

    await createNotification({
      userId: enrollment.internId._id,
      title: "Completion Certificate Issued",
      message: `Your certificate (${certId}) is ready to view and download.`,
      type: "system",
      link: "/certificates",
      email: enrollment.internId.email,
    });

    await logAudit({
      userId: req.user._id,
      action: "ISSUE_CERTIFICATE",
      entity: "Certificate",
      entityId: certificate._id,
      metadata: { certId },
      req,
    });

    return res.status(201).json({ certificate });
  })
);

router.get(
  "/:certId/pdf",
  asyncHandler(async (req, res) => {
    const cert = await Certificate.findOne({ certId: req.params.certId });
    if (!cert) throw new ApiError(404, "Certificate not found");

    const enrollment = await loadAccessibleEnrollment(req.user, cert.enrollmentId);
    const populated = await Enrollment.findById(enrollment._id)
      .populate("internId", "name")
      .populate("companyId", "name")
      .populate("internshipId", "title");

    const pdfBuffer = await buildCertificatePdfBuffer({
      certId: cert.certId,
      verificationCode: cert.verificationCode,
      internName: populated.internId.name,
      internshipTitle: populated.internshipId.title,
      companyName: populated.companyId.name,
      startDate: populated.startDate,
      endDate: populated.endDate,
      finalScore: cert.finalScore,
      grade: cert.grade,
      attendancePercent: cert.attendancePercent,
      issuedAt: cert.issuedAt,
    });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename=${cert.certId}.pdf`);
    res.send(pdfBuffer);
  })
);

module.exports = router;

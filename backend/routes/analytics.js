const express = require("express");
const Enrollment = require("../models/Enrollment");
const Attendance = require("../models/Attendance");
const Task = require("../models/Task");
const Evaluation = require("../models/Evaluation");
const Feedback = require("../models/Feedback");
const Certificate = require("../models/Certificate");
const asyncHandler = require("../utils/asyncHandler");
const {
  authenticate,
  authorize,
  getEnrollmentScopeFilter,
  loadAccessibleEnrollment,
} = require("../middleware/auth");
const { calculateAttendanceStats } = require("../utils/scoring");

const router = express.Router();

router.use(authenticate);

router.get(
  "/overview",
  asyncHandler(async (req, res) => {
    const scope = getEnrollmentScopeFilter(req.user);
    const enrollments = await Enrollment.find(scope)
      .populate("companyId", "name")
      .populate("internId", "department");

    const enrollmentIds = enrollments.map((e) => e._id);
    const [tasks, attendanceRecords, evaluations, certificates] = await Promise.all([
      Task.find({ enrollmentId: { $in: enrollmentIds } }),
      Attendance.find({ enrollmentId: { $in: enrollmentIds } }),
      Evaluation.find({ enrollmentId: { $in: enrollmentIds } }),
      Certificate.find({ enrollmentId: { $in: enrollmentIds } }),
    ]);

    const completedTasks = tasks.filter((t) => t.status === "reviewed").length;
    const taskCompletionRate =
      tasks.length > 0 ? Math.round((completedTasks / tasks.length) * 10000) / 100 : 0;

    const attendanceSummary = calculateAttendanceStats(attendanceRecords);

    const scoredEvals = evaluations.filter((e) => e.type !== "self_assessment");
    const averageScore =
      scoredEvals.length > 0
        ? Math.round(
            (scoredEvals.reduce((sum, e) => sum + e.totalScore, 0) / scoredEvals.length) * 100
          ) / 100
        : 0;

    res.json({
      totals: {
        enrollments: enrollments.length,
        activeEnrollments: enrollments.filter((e) => e.status === "active").length,
        completedEnrollments: enrollments.filter((e) => e.status === "completed").length,
        tasks: tasks.length,
        completedTasks,
        taskCompletionRate,
        attendancePercent: attendanceSummary.attendancePercent,
        averageEvaluationScore: averageScore,
        certificatesIssued: certificates.length,
      },
      attendanceBreakdown: attendanceSummary,
    });
  })
);

router.get(
  "/performance/:enrollmentId",
  asyncHandler(async (req, res) => {
    await loadAccessibleEnrollment(req.user, req.params.enrollmentId);
    const [evaluations, tasks, attendanceRecords, feedback] = await Promise.all([
      Evaluation.find({ enrollmentId: req.params.enrollmentId }).sort({ createdAt: 1 }),
      Task.find({ enrollmentId: req.params.enrollmentId }),
      Attendance.find({ enrollmentId: req.params.enrollmentId }),
      Feedback.find({ enrollmentId: req.params.enrollmentId }),
    ]);

    const trend = evaluations.map((ev) => ({
      date: ev.createdAt.toISOString().slice(0, 10),
      type: ev.type,
      evaluatorRole: ev.evaluatorRole,
      totalScore: ev.totalScore,
      grade: ev.grade,
    }));

    const taskStats = {
      total: tasks.length,
      todo: tasks.filter((t) => t.status === "todo").length,
      in_progress: tasks.filter((t) => t.status === "in_progress").length,
      submitted: tasks.filter((t) => t.status === "submitted").length,
      reviewed: tasks.filter((t) => t.status === "reviewed").length,
    };

    res.json({
      trend,
      taskStats,
      attendance: calculateAttendanceStats(attendanceRecords),
      feedbackCount: feedback.length,
    });
  })
);

router.get(
  "/mentors",
  authorize("admin", "faculty"),
  asyncHandler(async (_req, res) => {
    const enrollments = await Enrollment.find({ mentorId: { $ne: null } }).populate(
      "mentorId",
      "name email"
    );
    const evaluations = await Evaluation.find({ evaluatorRole: "mentor" });

    const byMentor = new Map();
    for (const e of enrollments) {
      if (!e.mentorId) continue;
      const key = String(e.mentorId._id);
      if (!byMentor.has(key)) {
        byMentor.set(key, {
          mentorId: key,
          mentorName: e.mentorId.name,
          mentorEmail: e.mentorId.email,
          internCount: 0,
          evaluationCount: 0,
          avgScoreGiven: 0,
          _sumScore: 0,
        });
      }
      byMentor.get(key).internCount += 1;
    }

    for (const ev of evaluations) {
      const key = String(ev.evaluatorId);
      if (byMentor.has(key)) {
        const entry = byMentor.get(key);
        entry.evaluationCount += 1;
        entry._sumScore += ev.totalScore;
      }
    }

    const mentors = Array.from(byMentor.values()).map((m) => ({
      mentorId: m.mentorId,
      mentorName: m.mentorName,
      mentorEmail: m.mentorEmail,
      internCount: m.internCount,
      evaluationCount: m.evaluationCount,
      avgScoreGiven:
        m.evaluationCount > 0 ? Math.round((m._sumScore / m.evaluationCount) * 100) / 100 : 0,
    }));

    res.json({ mentors });
  })
);

router.get(
  "/departments",
  authorize("admin", "faculty"),
  asyncHandler(async (_req, res) => {
    const enrollments = await Enrollment.find()
      .populate("internId", "department")
      .populate("companyId", "name");

    const byDepartment = {};
    const byCompany = {};

    for (const e of enrollments) {
      const dept = e.internId?.department || "Unassigned";
      const comp = e.companyId?.name || "Unknown";
      byDepartment[dept] = (byDepartment[dept] || 0) + 1;
      byCompany[comp] = (byCompany[comp] || 0) + 1;
    }

    res.json({
      departments: Object.entries(byDepartment).map(([name, count]) => ({ name, count })),
      companies: Object.entries(byCompany).map(([name, count]) => ({ name, count })),
    });
  })
);

router.get(
  "/export",
  authorize("admin", "faculty", "mentor"),
  asyncHandler(async (req, res) => {
    const scope = getEnrollmentScopeFilter(req.user);
    const enrollments = await Enrollment.find(scope)
      .populate("internId", "name email department")
      .populate("companyId", "name")
      .populate("internshipId", "title");

    const rows = await Promise.all(
      enrollments.map(async (e) => {
        const [attendance, evals] = await Promise.all([
          Attendance.find({ enrollmentId: e._id }),
          Evaluation.find({ enrollmentId: e._id, type: "final" }),
        ]);
        const att = calculateAttendanceStats(attendance);
        const finalEval = evals[0];
        return {
          internName: e.internId?.name || "",
          internEmail: e.internId?.email || "",
          department: e.internId?.department || "",
          company: e.companyId?.name || "",
          internship: e.internshipId?.title || "",
          status: e.status,
          attendancePercent: att.attendancePercent,
          finalScore: finalEval ? finalEval.totalScore : "",
          grade: finalEval ? finalEval.grade : "",
        };
      })
    );

    if (req.query.format === "csv") {
      const headers = [
        "Intern Name",
        "Intern Email",
        "Department",
        "Company",
        "Internship",
        "Status",
        "Attendance %",
        "Final Score",
        "Grade",
      ];
      const escapeCsv = (val) => `"${String(val ?? "").replace(/"/g, '""')}"`;
      const csvLines = [
        headers.join(","),
        ...rows.map((r) =>
          [
            r.internName,
            r.internEmail,
            r.department,
            r.company,
            r.internship,
            r.status,
            r.attendancePercent,
            r.finalScore,
            r.grade,
          ]
            .map(escapeCsv)
            .join(",")
        ),
      ];
      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", "attachment; filename=internship-report.csv");
      return res.send(csvLines.join("\n"));
    }

    return res.json({ rows });
  })
);

module.exports = router;

const mongoose = require("mongoose");

const gradeBandSchema = new mongoose.Schema(
  {
    grade: { type: String, required: true },
    minPercent: { type: Number, required: true, min: 0, max: 100 },
    maxPercent: { type: Number, required: true, min: 0, max: 100 },
  },
  { _id: false }
);

const settingSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: "global" },
    activeAcademicTerm: { type: String, default: "2026-2027" },
    minAttendancePercent: { type: Number, default: 75, min: 0, max: 100 },
    minPassingScore: { type: Number, default: 50, min: 0, max: 100 },
    gradingScale: {
      type: [gradeBandSchema],
      default: () => [
        { grade: "A+", minPercent: 90, maxPercent: 100 },
        { grade: "A", minPercent: 80, maxPercent: 89.99 },
        { grade: "B+", minPercent: 70, maxPercent: 79.99 },
        { grade: "B", minPercent: 60, maxPercent: 69.99 },
        { grade: "C", minPercent: 50, maxPercent: 59.99 },
        { grade: "F", minPercent: 0, maxPercent: 49.99 },
      ],
    },
    emailTemplates: {
      evaluationDueSubject: { type: String, default: "Internship Evaluation Due" },
      evaluationDueBody: {
        type: String,
        default: "Please complete your pending internship evaluation before the deadline.",
      },
      certificateIssuedSubject: { type: String, default: "Internship Certificate Issued" },
      certificateIssuedBody: {
        type: String,
        default: "Congratulations! Your internship completion certificate is now ready.",
      },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Setting", settingSchema);

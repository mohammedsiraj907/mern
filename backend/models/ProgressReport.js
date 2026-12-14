const mongoose = require("mongoose");

const progressReportSchema = new mongoose.Schema(
  {
    enrollmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Enrollment", required: true, index: true },
    internId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    weekNo: { type: Number, required: true, min: 1 },
    periodStart: { type: Date, default: null },
    periodEnd: { type: Date, default: null },
    activities: { type: String, required: true },
    hours: { type: Number, required: true, min: 0, max: 168 },
    learnings: { type: String, default: "" },
    blockers: { type: String, default: "" },
    status: {
      type: String,
      enum: ["draft", "submitted", "approved", "revision_requested"],
      default: "submitted",
    },
    mentorRemark: { type: String, trim: true, default: "" },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

progressReportSchema.index({ enrollmentId: 1, weekNo: 1 }, { unique: true });

module.exports = mongoose.model("ProgressReport", progressReportSchema);

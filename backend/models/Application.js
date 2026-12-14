const mongoose = require("mongoose");

const applicationSchema = new mongoose.Schema(
  {
    internshipId: { type: mongoose.Schema.Types.ObjectId, ref: "Internship", required: true, index: true },
    internId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    resumeUrl: { type: String, default: "" },
    coverNote: { type: String, trim: true, default: "" },
    status: {
      type: String,
      enum: ["applied", "shortlisted", "approved", "rejected", "withdrawn"],
      default: "applied",
      index: true,
    },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    reviewedAt: { type: Date, default: null },
    reviewNote: { type: String, trim: true, default: "" },
  },
  { timestamps: true }
);

applicationSchema.index({ internshipId: 1, internId: 1 }, { unique: true });

module.exports = mongoose.model("Application", applicationSchema);

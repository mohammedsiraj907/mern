const mongoose = require("mongoose");

const checklistItemSchema = new mongoose.Schema(
  {
    item: { type: String, required: true, trim: true },
    completed: { type: Boolean, default: false },
    completedAt: { type: Date, default: null },
  },
  { _id: true }
);

const enrollmentSchema = new mongoose.Schema(
  {
    internId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    internshipId: { type: mongoose.Schema.Types.ObjectId, ref: "Internship", required: true, index: true },
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: "Company", required: true, index: true },
    mentorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
    facultyId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
    status: {
      type: String,
      enum: ["pending_onboarding", "active", "completed", "terminated"],
      default: "pending_onboarding",
      index: true,
    },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    onboarding: {
      offerLetterUrl: { type: String, default: "" },
      documentsVerified: { type: Boolean, default: false },
      verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
      verifiedAt: { type: Date, default: null },
      checklist: {
        type: [checklistItemSchema],
        default: () => [
          { item: "Upload signed offer letter", completed: false },
          { item: "Complete college NOC & ID verification", completed: false },
          { item: "Attend company orientation & tool setup", completed: false },
        ],
      },
    },
  },
  { timestamps: true }
);

enrollmentSchema.index({ internId: 1, internshipId: 1 }, { unique: true });

module.exports = mongoose.model("Enrollment", enrollmentSchema);

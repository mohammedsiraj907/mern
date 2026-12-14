const mongoose = require("mongoose");

const scoreEntrySchema = new mongoose.Schema(
  {
    criterionName: { type: String, required: true },
    score: { type: Number, required: true, min: 0 },
    maxScore: { type: Number, required: true, min: 1 },
    weight: { type: Number, required: true, min: 1 },
    comment: { type: String, trim: true, default: "" },
  },
  { _id: false }
);

const evaluationSchema = new mongoose.Schema(
  {
    enrollmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Enrollment", required: true, index: true },
    evaluatorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    evaluatorRole: {
      type: String,
      enum: ["admin", "mentor", "faculty", "intern"],
      required: true,
    },
    type: {
      type: String,
      enum: ["monthly", "mid_term", "final", "self_assessment"],
      required: true,
    },
    rubricId: { type: mongoose.Schema.Types.ObjectId, ref: "Rubric", required: true },
    scores: { type: [scoreEntrySchema], default: [] },
    totalScore: { type: Number, min: 0, max: 100, default: 0 },
    grade: { type: String, default: "" },
    remarks: { type: String, trim: true, default: "" },
    status: {
      type: String,
      enum: ["draft", "submitted", "finalized"],
      default: "submitted",
    },
    finalizedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

evaluationSchema.index({ enrollmentId: 1, type: 1, evaluatorRole: 1 });

module.exports = mongoose.model("Evaluation", evaluationSchema);

const mongoose = require("mongoose");

const criterionSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: "" },
    weight: { type: Number, required: true, min: 1, max: 100 },
    maxScore: { type: Number, required: true, min: 1, default: 10 },
  },
  { _id: false }
);

const rubricSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: "" },
    academicTerm: { type: String, trim: true, default: "2026-2027" },
    isDefault: { type: Boolean, default: false },
    criteria: {
      type: [criterionSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: "Rubric must have at least one criterion",
      },
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Rubric", rubricSchema);

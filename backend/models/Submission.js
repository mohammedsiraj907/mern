const mongoose = require("mongoose");

const fileItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    url: { type: String, required: true },
  },
  { _id: false }
);

const submissionSchema = new mongoose.Schema(
  {
    taskId: { type: mongoose.Schema.Types.ObjectId, ref: "Task", required: true, index: true },
    enrollmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Enrollment", required: true, index: true },
    internId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    fileUrls: { type: [fileItemSchema], default: [] },
    links: { type: [String], default: [] },
    notes: { type: String, trim: true, default: "" },
    submittedAt: { type: Date, default: Date.now },
    mentorRating: { type: Number, min: 1, max: 5, default: null },
    mentorComment: { type: String, trim: true, default: "" },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Submission", submissionSchema);

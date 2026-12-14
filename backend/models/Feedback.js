const mongoose = require("mongoose");

const replySchema = new mongoose.Schema(
  {
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    authorName: { type: String, required: true },
    authorRole: { type: String, required: true },
    message: { type: String, required: true, trim: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const feedbackSchema = new mongoose.Schema(
  {
    // Intentionally null when isAnonymous === true so identity cannot be leaked or recovered
    fromUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    toUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    enrollmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Enrollment", required: true, index: true },
    taskId: { type: mongoose.Schema.Types.ObjectId, ref: "Task", default: null },
    type: {
      type: String,
      enum: [
        "mentor_to_intern",
        "intern_to_mentor",
        "intern_to_company",
        "faculty_remark",
        "program_feedback",
      ],
      required: true,
    },
    rating: { type: Number, min: 1, max: 5, default: 5 },
    comment: { type: String, required: true, trim: true },
    isAnonymous: { type: Boolean, default: false },
    acknowledgedByIntern: { type: Boolean, default: false },
    acknowledgedAt: { type: Date, default: null },
    replies: { type: [replySchema], default: [] },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Feedback", feedbackSchema);

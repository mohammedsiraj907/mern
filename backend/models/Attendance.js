const mongoose = require("mongoose");

const attendanceSchema = new mongoose.Schema(
  {
    enrollmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Enrollment", required: true, index: true },
    internId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    date: { type: String, required: true }, // YYYY-MM-DD in UTC/local ISO date
    checkIn: { type: Date, default: null },
    checkOut: { type: Date, default: null },
    status: {
      type: String,
      enum: ["present", "late", "absent", "leave", "half_day"],
      default: "present",
    },
    leaveReason: { type: String, trim: true, default: "" },
    leaveStatus: {
      type: String,
      enum: ["none", "pending", "approved", "rejected"],
      default: "none",
    },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    notes: { type: String, trim: true, default: "" },
  },
  { timestamps: true }
);

attendanceSchema.index({ internId: 1, date: 1 }, { unique: true });
attendanceSchema.index({ enrollmentId: 1, date: -1 });

module.exports = mongoose.model("Attendance", attendanceSchema);

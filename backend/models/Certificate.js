const mongoose = require("mongoose");

const certificateSchema = new mongoose.Schema(
  {
    enrollmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Enrollment", required: true, unique: true },
    internId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    certId: { type: String, required: true, unique: true },
    verificationCode: { type: String, required: true },
    attendancePercent: { type: Number, required: true },
    finalScore: { type: Number, required: true },
    grade: { type: String, required: true },
    status: { type: String, enum: ["issued", "revoked"], default: "issued" },
    issuedAt: { type: Date, default: Date.now },
    issuedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    pdfUrl: { type: String, default: "" },
    completionLetterUrl: { type: String, default: "" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Certificate", certificateSchema);

const mongoose = require("mongoose");

const ROLES = ["admin", "mentor", "faculty", "intern", "hr"];

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, default: "intern", index: true },
    department: { type: String, trim: true, default: "" },
    phone: { type: String, trim: true, default: "" },
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: "Company", default: null },
    avatarUrl: { type: String, default: "" },
    isActive: { type: Boolean, default: true },
    refreshTokenHash: { type: String, default: null, select: false },
    resetTokenHash: { type: String, default: null, select: false },
    resetTokenExpiresAt: { type: Date, default: null, select: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);
module.exports.ROLES = ROLES;

const User = require("../models/User");
const Enrollment = require("../models/Enrollment");
const { ApiError } = require("../utils/apiError");
const { verifyAccessToken } = require("../utils/tokens");
const asyncHandler = require("../utils/asyncHandler");

const authenticate = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;

  if (!token) {
    throw new ApiError(401, "Authentication required");
  }

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch {
    throw new ApiError(401, "Invalid or expired access token");
  }

  const user = await User.findById(payload.sub);
  if (!user || !user.isActive) {
    throw new ApiError(401, "Account inactive or not found");
  }

  req.user = user;
  next();
});

const authorize = (...allowedRoles) => (req, _res, next) => {
  if (!req.user) {
    return next(new ApiError(401, "Authentication required"));
  }
  if (!allowedRoles.includes(req.user.role)) {
    return next(new ApiError(403, "Insufficient permissions for this action"));
  }
  return next();
};

const canAccessEnrollment = (user, enrollment) => {
  if (!user || !enrollment) return false;
  if (user.role === "admin") return true;
  if (user.role === "intern") return String(enrollment.internId) === String(user._id);
  if (user.role === "mentor") return String(enrollment.mentorId) === String(user._id);
  if (user.role === "faculty") return String(enrollment.facultyId) === String(user._id);
  if (user.role === "hr") {
    return Boolean(user.companyId && String(enrollment.companyId) === String(user.companyId));
  }
  return false;
};

const getEnrollmentScopeFilter = (user) => {
  if (user.role === "admin") return {};
  if (user.role === "intern") return { internId: user._id };
  if (user.role === "mentor") return { mentorId: user._id };
  if (user.role === "faculty") return { facultyId: user._id };
  if (user.role === "hr" && user.companyId) return { companyId: user.companyId };
  return { _id: null };
};

const loadAccessibleEnrollment = async (user, enrollmentId) => {
  const enrollment = await Enrollment.findById(enrollmentId);
  if (!enrollment) {
    throw new ApiError(404, "Enrollment not found");
  }
  if (!canAccessEnrollment(user, enrollment)) {
    throw new ApiError(403, "You do not have access to this enrollment");
  }
  return enrollment;
};

module.exports = {
  authenticate,
  authorize,
  canAccessEnrollment,
  getEnrollmentScopeFilter,
  loadAccessibleEnrollment,
};

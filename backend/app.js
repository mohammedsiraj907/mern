const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const cookieParser = require("cookie-parser");
const rateLimit = require("express-rate-limit");
const { getAllowedOrigins } = require("./config/env");
const { errorHandler, ApiError } = require("./utils/apiError");

const authRoutes = require("./routes/auth");
const userRoutes = require("./routes/users");
const companyRoutes = require("./routes/companies");
const internshipRoutes = require("./routes/internships");
const enrollmentRoutes = require("./routes/enrollments");
const attendanceRoutes = require("./routes/attendance");
const taskRoutes = require("./routes/tasks");
const reportRoutes = require("./routes/reports");
const rubricRoutes = require("./routes/rubrics");
const evaluationRoutes = require("./routes/evaluations");
const feedbackRoutes = require("./routes/feedback");
const analyticsRoutes = require("./routes/analytics");
const certificateRoutes = require("./routes/certificates");
const notificationRoutes = require("./routes/notifications");
const settingsRoutes = require("./routes/settings");
const uploadRoutes = require("./routes/uploads");

const app = express();

// Trust Render's reverse proxy for rate limiting & secure cookies
app.set("trust proxy", 1);

app.use(helmet());

const allowedOrigins = getAllowedOrigins();
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new ApiError(403, `CORS origin ${origin} not allowed`));
    },
    credentials: true,
  })
);

app.use(express.json({ limit: "2mb" }));
app.use(cookieParser());

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
});

// Render health check endpoint
app.get("/health", (_req, res) => {
  res.status(200).json({ status: "ok", timestamp: new Date().toISOString() });
});

app.use("/api/auth", authLimiter, authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/companies", companyRoutes);
app.use("/api/internships", internshipRoutes);
app.use("/api/enrollments", enrollmentRoutes);
app.use("/api/attendance", attendanceRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/rubrics", rubricRoutes);
app.use("/api/evaluations", evaluationRoutes);
app.use("/api/feedback", feedbackRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/certificates", certificateRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/settings", settingsRoutes);
app.use("/api/uploads", uploadRoutes);

app.use((_req, _res, next) => {
  next(new ApiError(404, "API route not found"));
});

app.use(errorHandler);

module.exports = app;

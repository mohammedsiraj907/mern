const express = require("express");
const { authenticate } = require("../middleware/auth");
const { configureCloudinary, cloudinary } = require("../utils/pdf");
const { ApiError } = require("../utils/apiError");

const router = express.Router();

router.use(authenticate);

/**
 * Generates a short-lived Cloudinary signature for direct browser uploads
 * so files never touch Render's ephemeral local filesystem.
 */
router.post("/signature", (req, res, next) => {
  if (!configureCloudinary()) {
    return next(
      new ApiError(
        503,
        "Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET."
      )
    );
  }

  const timestamp = Math.round(Date.now() / 1000);
  const folder = String(req.body?.folder || "internship-monitor/uploads").replace(/[^a-zA-Z0-9/_-]/g, "");
  const signature = cloudinary.utils.api_sign_request(
    { timestamp, folder },
    process.env.CLOUDINARY_API_SECRET
  );

  return res.json({
    timestamp,
    signature,
    folder,
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
  });
});

module.exports = router;

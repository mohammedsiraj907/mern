const crypto = require("crypto");
const jwt = require("jsonwebtoken");

const getAccessSecret = () => process.env.JWT_SECRET || "dev-access-secret-change-in-prod";
const getRefreshSecret = () => process.env.JWT_REFRESH_SECRET || "dev-refresh-secret-change-in-prod";

const signAccessToken = (user) =>
  jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
      email: user.email,
      companyId: user.companyId ? String(user.companyId) : null,
    },
    getAccessSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || "15m" }
  );

const signRefreshToken = (user) =>
  jwt.sign({ sub: String(user._id) }, getRefreshSecret(), {
    expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "7d",
  });

const verifyAccessToken = (token) => jwt.verify(token, getAccessSecret());
const verifyRefreshToken = (token) => jwt.verify(token, getRefreshSecret());

const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

module.exports = {
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  hashToken,
};

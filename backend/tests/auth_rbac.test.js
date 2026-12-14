const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const app = require("../app");
const { signAccessToken, verifyAccessToken, signRefreshToken, verifyRefreshToken } = require("../utils/tokens");
const { authorize, canAccessEnrollment } = require("../middleware/auth");

test("JWT access and refresh tokens sign and verify payload", () => {
  const user = {
    _id: "65f1a2b3c4d5e6f7a8b9c0d1",
    role: "mentor",
    email: "mentor@example.com",
    companyId: "65f1a2b3c4d5e6f7a8b9c0d2",
  };

  const access = signAccessToken(user);
  const decodedAccess = verifyAccessToken(access);
  assert.equal(decodedAccess.sub, user._id);
  assert.equal(decodedAccess.role, "mentor");

  const refresh = signRefreshToken(user);
  const decodedRefresh = verifyRefreshToken(refresh);
  assert.equal(decodedRefresh.sub, user._id);
});

test("authorize middleware blocks unauthorized role and allows authorized role", () => {
  const guard = authorize("admin", "mentor");

  let nextErr = null;
  guard({ user: { role: "intern" } }, {}, (err) => {
    nextErr = err;
  });
  assert.equal(nextErr.statusCode, 403);

  let okErr = "unset";
  guard({ user: { role: "mentor" } }, {}, (err) => {
    okErr = err;
  });
  assert.equal(okErr, undefined);
});

test("canAccessEnrollment enforces strict ownership per role", () => {
  const enrollment = {
    internId: "intern-1",
    mentorId: "mentor-1",
    facultyId: "faculty-1",
    companyId: "company-1",
  };

  assert.equal(canAccessEnrollment({ _id: "admin-1", role: "admin" }, enrollment), true);
  assert.equal(canAccessEnrollment({ _id: "intern-1", role: "intern" }, enrollment), true);
  assert.equal(canAccessEnrollment({ _id: "intern-2", role: "intern" }, enrollment), false);
  assert.equal(canAccessEnrollment({ _id: "mentor-1", role: "mentor" }, enrollment), true);
  assert.equal(canAccessEnrollment({ _id: "mentor-2", role: "mentor" }, enrollment), false);
  assert.equal(canAccessEnrollment({ _id: "faculty-1", role: "faculty" }, enrollment), true);
  assert.equal(canAccessEnrollment({ _id: "hr-1", role: "hr", companyId: "company-1" }, enrollment), true);
  assert.equal(canAccessEnrollment({ _id: "hr-2", role: "hr", companyId: "company-2" }, enrollment), false);
});

test("GET /health returns 200 ok for Render health checks", async () => {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();

  try {
    const res = await fetch(`http://127.0.0.1:${port}/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, "ok");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

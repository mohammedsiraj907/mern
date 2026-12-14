const test = require("node:test");
const assert = require("node:assert/strict");
const {
  calculateWeightedScore,
  resolveGrade,
  calculateAttendanceStats,
  checkCertificateEligibility,
} = require("../utils/scoring");

test("calculateWeightedScore computes normalized weighted percentage", () => {
  const criteria = [
    { name: "Technical Skills", weight: 50, maxScore: 10 },
    { name: "Communication", weight: 50, maxScore: 10 },
  ];
  const submitted = [
    { criterionName: "Technical Skills", score: 8 },
    { criterionName: "Communication", score: 10 },
  ];

  const result = calculateWeightedScore(criteria, submitted);
  assert.equal(result.totalScore, 90);
  assert.equal(result.normalizedEntries.length, 2);
});

test("calculateWeightedScore rejects score above maxScore", () => {
  const criteria = [{ name: "Technical Skills", weight: 100, maxScore: 10 }];
  assert.throws(
    () => calculateWeightedScore(criteria, [{ criterionName: "Technical Skills", score: 12 }]),
    /must be between 0 and 10/
  );
});

test("resolveGrade maps scores to configured grade bands", () => {
  assert.equal(resolveGrade(92), "A+");
  assert.equal(resolveGrade(84), "A");
  assert.equal(resolveGrade(73), "B+");
  assert.equal(resolveGrade(42), "F");
});

test("calculateAttendanceStats handles present, late, half_day, absent", () => {
  const stats = calculateAttendanceStats([
    { status: "present" },
    { status: "late" },
    { status: "half_day" },
    { status: "absent" },
  ]);
  assert.equal(stats.total, 4);
  assert.equal(stats.attendancePercent, 62.5);
});

test("checkCertificateEligibility enforces attendance, score, and finalized evaluation", () => {
  const pass = checkCertificateEligibility({
    attendancePercent: 85,
    finalScore: 78,
    hasFinalEvaluation: true,
    minAttendancePercent: 75,
    minPassingScore: 50,
  });
  assert.equal(pass.eligible, true);
  assert.deepEqual(pass.reasons, []);

  const fail = checkCertificateEligibility({
    attendancePercent: 60,
    finalScore: 45,
    hasFinalEvaluation: false,
    minAttendancePercent: 75,
    minPassingScore: 50,
  });
  assert.equal(fail.eligible, false);
  assert.equal(fail.reasons.length, 3);
});

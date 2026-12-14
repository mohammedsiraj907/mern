const DEFAULT_GRADING_SCALE = [
  { grade: "A+", minPercent: 90, maxPercent: 100 },
  { grade: "A", minPercent: 80, maxPercent: 89.99 },
  { grade: "B+", minPercent: 70, maxPercent: 79.99 },
  { grade: "B", minPercent: 60, maxPercent: 69.99 },
  { grade: "C", minPercent: 50, maxPercent: 59.99 },
  { grade: "F", minPercent: 0, maxPercent: 49.99 },
];

/**
 * Computes normalized 0..100 weighted percentage from rubric criteria and submitted scores.
 */
const calculateWeightedScore = (criteria, submittedScores) => {
  if (!Array.isArray(criteria) || criteria.length === 0) {
    throw new Error("Rubric criteria are required");
  }

  const scoreMap = new Map(
    (submittedScores || []).map((entry) => [String(entry.criterionName).trim().toLowerCase(), entry])
  );

  let totalWeight = 0;
  let weightedSum = 0;
  const normalizedEntries = [];

  for (const criterion of criteria) {
    const key = criterion.name.trim().toLowerCase();
    const match = scoreMap.get(key);
    const rawScore = match ? Number(match.score) : 0;

    if (Number.isNaN(rawScore) || rawScore < 0 || rawScore > criterion.maxScore) {
      throw new Error(
        `Invalid score for "${criterion.name}": must be between 0 and ${criterion.maxScore}`
      );
    }

    const ratio = rawScore / criterion.maxScore;
    weightedSum += ratio * criterion.weight;
    totalWeight += criterion.weight;

    normalizedEntries.push({
      criterionName: criterion.name,
      score: rawScore,
      maxScore: criterion.maxScore,
      weight: criterion.weight,
      comment: match?.comment ? String(match.comment).trim() : "",
    });
  }

  if (totalWeight <= 0) {
    throw new Error("Total rubric weight must be greater than zero");
  }

  const totalScore = Math.round((weightedSum / totalWeight) * 10000) / 100;
  return { totalScore, normalizedEntries };
};

const resolveGrade = (score, gradingScale = DEFAULT_GRADING_SCALE) => {
  const sorted = [...gradingScale].sort((a, b) => b.minPercent - a.minPercent);
  for (const band of sorted) {
    if (score >= band.minPercent && score <= band.maxPercent) {
      return band.grade;
    }
  }
  const fallback = sorted.find((band) => score >= band.minPercent);
  return fallback ? fallback.grade : "F";
};

const calculateAttendanceStats = (records = []) => {
  const counts = {
    total: records.length,
    present: 0,
    late: 0,
    half_day: 0,
    leave: 0,
    absent: 0,
  };

  for (const rec of records) {
    if (rec.status && counts[rec.status] !== undefined) {
      counts[rec.status] += 1;
    }
  }

  // Late counts as attended; half_day counts as 0.5; approved leave excluded from denominator or counted as 0?
  // Standard academic formula: (present + late + 0.5 * half_day) / total * 100
  const attendedUnits = counts.present + counts.late + counts.half_day * 0.5;
  const attendancePercent =
    counts.total > 0 ? Math.round((attendedUnits / counts.total) * 10000) / 100 : 0;

  return { ...counts, attendancePercent };
};

const checkCertificateEligibility = ({
  attendancePercent,
  finalScore,
  hasFinalEvaluation,
  minAttendancePercent = 75,
  minPassingScore = 50,
}) => {
  const reasons = [];
  if (!hasFinalEvaluation) {
    reasons.push("Final evaluation has not been finalized");
  }
  if (attendancePercent < minAttendancePercent) {
    reasons.push(
      `Attendance ${attendancePercent}% is below minimum required ${minAttendancePercent}%`
    );
  }
  if (finalScore < minPassingScore) {
    reasons.push(`Final score ${finalScore}% is below minimum passing ${minPassingScore}%`);
  }

  return {
    eligible: reasons.length === 0,
    reasons,
    attendancePercent,
    finalScore,
    minAttendancePercent,
    minPassingScore,
  };
};

module.exports = {
  DEFAULT_GRADING_SCALE,
  calculateWeightedScore,
  resolveGrade,
  calculateAttendanceStats,
  checkCertificateEligibility,
};

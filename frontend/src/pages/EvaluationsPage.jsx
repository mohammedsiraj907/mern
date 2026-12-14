import React, { useEffect, useState } from "react";
import api, { getErrorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function EvaluationsPage() {
  const { user } = useAuth();
  const [enrollments, setEnrollments] = useState([]);
  const [selectedEnrollment, setSelectedEnrollment] = useState("");
  const [rubrics, setRubrics] = useState([]);
  const [selectedRubricId, setSelectedRubricId] = useState("");
  const [evalType, setEvalType] = useState(user?.role === "intern" ? "self_assessment" : "mid_term");
  const [scores, setScores] = useState({});
  const [remarks, setRemarks] = useState("");
  const [evaluations, setEvaluations] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    Promise.all([api.get("/enrollments"), api.get("/rubrics")]).then(([eRes, rRes]) => {
      const enr = eRes.data.enrollments || [];
      const rub = rRes.data.rubrics || [];
      setEnrollments(enr);
      setRubrics(rub);
      if (enr[0]) setSelectedEnrollment(enr[0]._id);
      if (rub[0]) setSelectedRubricId(rub[0]._id);
    });
  }, []);

  const loadEvaluations = async (id) => {
    if (!id) return;
    const res = await api.get(`/evaluations?enrollmentId=${id}`);
    setEvaluations(res.data.evaluations || []);
  };

  useEffect(() => {
    loadEvaluations(selectedEnrollment);
  }, [selectedEnrollment]);

  const activeRubric = rubrics.find((r) => r._id === selectedRubricId);

  const submitEvaluation = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");
    if (!activeRubric) return;

    const payloadScores = activeRubric.criteria.map((c) => ({
      criterionName: c.name,
      score: Number(scores[c.name] ?? c.maxScore),
    }));

    try {
      await api.post("/evaluations", {
        enrollmentId: selectedEnrollment,
        type: evalType,
        rubricId: activeRubric._id,
        scores: payloadScores,
        remarks,
      });
      setMessage("Evaluation saved with auto-calculated weighted score & grade");
      setRemarks("");
      loadEvaluations(selectedEnrollment);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const finalizeEval = async (id) => {
    try {
      await api.patch(`/evaluations/${id}/finalize`);
      loadEvaluations(selectedEnrollment);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Evaluations & Rubrics</h1>
        <select className="input max-w-xs" value={selectedEnrollment} onChange={(e) => setSelectedEnrollment(e.target.value)}>
          {enrollments.map((e) => (
            <option key={e._id} value={e._id}>{e.internId?.name} — {e.internshipId?.title}</option>
          ))}
        </select>
      </div>

      {message && <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-sm text-emerald-700">{message}</div>}
      {error && <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-sm text-rose-700">{error}</div>}

      {selectedEnrollment && activeRubric && (
        <form onSubmit={submitEvaluation} className="card p-5 space-y-4">
          <h2 className="font-semibold text-slate-900">
            {user?.role === "intern" ? "Submit Self-Assessment" : "Submit Rubric Evaluation"}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select className="input" value={selectedRubricId} onChange={(e) => setSelectedRubricId(e.target.value)}>
              {rubrics.map((r) => (
                <option key={r._id} value={r._id}>{r.name}</option>
              ))}
            </select>
            <select
              className="input"
              value={evalType}
              onChange={(e) => setEvalType(e.target.value)}
              disabled={user?.role === "intern"}
            >
              {user?.role === "intern" ? (
                <option value="self_assessment">Self Assessment</option>
              ) : (
                <>
                  <option value="monthly">Monthly</option>
                  <option value="mid_term">Mid-Term</option>
                  <option value="final">Final</option>
                </>
              )}
            </select>
          </div>

          <div className="space-y-2">
            {activeRubric.criteria.map((c) => (
              <div key={c.name} className="flex items-center justify-between gap-4 border border-slate-200 rounded-lg p-3">
                <div>
                  <div className="text-sm font-medium text-slate-900">{c.name}</div>
                  <div className="text-xs text-slate-500">Weight: {c.weight}% • Max: {c.maxScore}</div>
                </div>
                <input
                  type="number"
                  min={0}
                  max={c.maxScore}
                  step="0.5"
                  className="input w-28"
                  value={scores[c.name] ?? c.maxScore}
                  onChange={(e) => setScores({ ...scores, [c.name]: e.target.value })}
                />
              </div>
            ))}
          </div>

          <textarea
            rows={2}
            className="input"
            placeholder="Overall remarks"
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
          />
          <button className="btn-primary">Submit Evaluation</button>
        </form>
      )}

      <div className="space-y-3">
        {evaluations.map((ev) => (
          <div key={ev._id} className="card p-5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-semibold text-slate-900 capitalize">
                  {ev.type.replace("_", " ")} ({ev.evaluatorRole})
                </div>
                <div className="text-xs text-slate-500">By {ev.evaluatorId?.name}</div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-lg font-bold text-indigo-600">{ev.totalScore}% ({ev.grade})</span>
                <span className="badge bg-slate-100 text-slate-700">{ev.status}</span>
                {["admin", "mentor", "faculty"].includes(user?.role) && ev.status !== "finalized" && (
                  <button onClick={() => finalizeEval(ev._id)} className="btn-secondary py-1 px-2 text-xs">
                    Finalize
                  </button>
                )}
              </div>
            </div>
            {ev.remarks && <p className="text-sm text-slate-600">{ev.remarks}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

import React, { useEffect, useState } from "react";
import api, { getErrorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function ReportsPage() {
  const { user } = useAuth();
  const [enrollments, setEnrollments] = useState([]);
  const [selectedEnrollment, setSelectedEnrollment] = useState("");
  const [reports, setReports] = useState([]);
  const [form, setForm] = useState({ weekNo: 1, hours: 40, activities: "", learnings: "", blockers: "" });
  const [remarkById, setRemarkById] = useState({});
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/enrollments").then((res) => {
      const list = res.data.enrollments || [];
      setEnrollments(list);
      if (list[0]) setSelectedEnrollment(list[0]._id);
    });
  }, []);

  const loadReports = async (id) => {
    if (!id) return;
    const res = await api.get(`/reports?enrollmentId=${id}`);
    setReports(res.data.reports || []);
  };

  useEffect(() => {
    loadReports(selectedEnrollment);
  }, [selectedEnrollment]);

  const submitReport = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await api.post("/reports", {
        enrollmentId: selectedEnrollment,
        weekNo: Number(form.weekNo),
        hours: Number(form.hours),
        activities: form.activities,
        learnings: form.learnings,
        blockers: form.blockers,
      });
      setForm({ weekNo: Number(form.weekNo) + 1, hours: 40, activities: "", learnings: "", blockers: "" });
      loadReports(selectedEnrollment);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const reviewReport = async (id, status) => {
    try {
      await api.patch(`/reports/${id}/review`, { status, mentorRemark: remarkById[id] || "" });
      loadReports(selectedEnrollment);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Weekly Progress Reports</h1>
        <select className="input max-w-xs" value={selectedEnrollment} onChange={(e) => setSelectedEnrollment(e.target.value)}>
          {enrollments.map((e) => (
            <option key={e._id} value={e._id}>{e.internId?.name} — {e.internshipId?.title}</option>
          ))}
        </select>
      </div>

      {error && <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-sm text-rose-700">{error}</div>}

      {user?.role === "intern" && selectedEnrollment && (
        <form onSubmit={submitReport} className="card p-5 space-y-3">
          <h2 className="font-semibold text-slate-900">Submit Weekly Report</h2>
          <div className="grid grid-cols-2 gap-3">
            <input type="number" min={1} className="input" placeholder="Week #" value={form.weekNo} onChange={(e) => setForm({ ...form, weekNo: e.target.value })} />
            <input type="number" min={0} max={168} className="input" placeholder="Hours worked" value={form.hours} onChange={(e) => setForm({ ...form, hours: e.target.value })} />
          </div>
          <textarea required rows={2} className="input" placeholder="Key activities completed" value={form.activities} onChange={(e) => setForm({ ...form, activities: e.target.value })} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input className="input" placeholder="Key learnings" value={form.learnings} onChange={(e) => setForm({ ...form, learnings: e.target.value })} />
            <input className="input" placeholder="Blockers (if any)" value={form.blockers} onChange={(e) => setForm({ ...form, blockers: e.target.value })} />
          </div>
          <button className="btn-primary">Submit Report</button>
        </form>
      )}

      <div className="space-y-3">
        {reports.map((r) => (
          <div key={r._id} className="card p-5 space-y-2">
            <div className="flex items-center justify-between">
              <div className="font-semibold text-slate-900">Week {r.weekNo} • {r.hours} hrs</div>
              <span className="badge bg-indigo-50 text-indigo-700">{r.status.replace("_", " ")}</span>
            </div>
            <p className="text-sm text-slate-700">{r.activities}</p>
            {r.learnings && <p className="text-xs text-slate-500"><strong>Learnings:</strong> {r.learnings}</p>}
            {r.blockers && <p className="text-xs text-rose-600"><strong>Blockers:</strong> {r.blockers}</p>}
            {r.mentorRemark && <p className="text-xs text-emerald-700"><strong>Remark:</strong> {r.mentorRemark}</p>}

            {["admin", "mentor", "faculty"].includes(user?.role) && r.status === "submitted" && (
              <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                <input
                  className="input flex-1"
                  placeholder="Mentor / Faculty remark"
                  value={remarkById[r._id] || ""}
                  onChange={(e) => setRemarkById({ ...remarkById, [r._id]: e.target.value })}
                />
                <button onClick={() => reviewReport(r._id, "approved")} className="btn-primary">Approve</button>
                <button onClick={() => reviewReport(r._id, "revision_requested")} className="btn-secondary">Request Revision</button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

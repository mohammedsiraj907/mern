import React, { useEffect, useState } from "react";
import api, { getErrorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function EnrollmentsPage() {
  const { user } = useAuth();
  const [enrollments, setEnrollments] = useState([]);
  const [mentors, setMentors] = useState([]);
  const [facultyList, setFacultyList] = useState([]);
  const [offerUrlById, setOfferUrlById] = useState({});
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadData = async () => {
    try {
      const res = await api.get("/enrollments");
      setEnrollments(res.data.enrollments || []);
      if (user?.role === "admin") {
        const [mRes, fRes] = await Promise.all([
          api.get("/users?role=mentor"),
          api.get("/users?role=faculty"),
        ]);
        setMentors(mRes.data.users || []);
        setFacultyList(fRes.data.users || []);
      }
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const assignPeople = async (id, field, value) => {
    try {
      await api.patch(`/enrollments/${id}/assign`, { [field]: value || null });
      setMessage("Assignment updated");
      loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const toggleChecklist = async (enrollment, itemIndex) => {
    const updated = enrollment.onboarding.checklist.map((c, idx) =>
      idx === itemIndex ? { item: c.item, completed: !c.completed } : { item: c.item, completed: c.completed }
    );
    try {
      await api.patch(`/enrollments/${enrollment._id}/onboarding`, { checklist: updated });
      loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const saveOfferLetter = async (id) => {
    try {
      await api.patch(`/enrollments/${id}/onboarding`, { offerLetterUrl: offerUrlById[id] || "" });
      setMessage("Offer letter saved");
      loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const verifyDocs = async (id, verified) => {
    try {
      await api.patch(`/enrollments/${id}/onboarding`, { documentsVerified: verified });
      setMessage("Verification updated");
      loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Enrollments & Onboarding</h1>

      {message && <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-sm text-emerald-700">{message}</div>}
      {error && <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-sm text-rose-700">{error}</div>}

      <div className="space-y-4">
        {enrollments.map((enr) => (
          <div key={enr._id} className="card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-semibold text-slate-900">
                  {enr.internId?.name} — {enr.internshipId?.title}
                </div>
                <div className="text-xs text-slate-500">
                  {enr.companyId?.name} • Mentor: {enr.mentorId?.name || "Unassigned"} • Faculty:{" "}
                  {enr.facultyId?.name || "Unassigned"}
                </div>
              </div>
              <span className="badge bg-indigo-50 text-indigo-700">
                {enr.status.replace("_", " ")}
              </span>
            </div>

            {user?.role === "admin" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Assign Mentor</label>
                  <select
                    className="input"
                    value={enr.mentorId?._id || ""}
                    onChange={(e) => assignPeople(enr._id, "mentorId", e.target.value)}
                  >
                    <option value="">-- Select Mentor --</option>
                    {mentors.map((m) => (
                      <option key={m._id} value={m._id}>{m.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Assign Faculty Guide</label>
                  <select
                    className="input"
                    value={enr.facultyId?._id || ""}
                    onChange={(e) => assignPeople(enr._id, "facultyId", e.target.value)}
                  >
                    <option value="">-- Select Faculty --</option>
                    {facultyList.map((f) => (
                      <option key={f._id} value={f._id}>{f.name}</option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div className="pt-2 border-t border-slate-100 space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Onboarding Checklist
              </div>
              <div className="space-y-1.5">
                {(enr.onboarding?.checklist || []).map((item, idx) => (
                  <label key={idx} className="flex items-center gap-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={item.completed}
                      onChange={() => toggleChecklist(enr, idx)}
                      disabled={!["admin", "hr", "intern"].includes(user?.role)}
                    />
                    <span className={item.completed ? "line-through text-slate-400" : ""}>
                      {item.item}
                    </span>
                  </label>
                ))}
              </div>

              {["admin", "hr", "intern"].includes(user?.role) && (
                <div className="flex flex-wrap gap-2 pt-2">
                  <input
                    className="input max-w-md"
                    placeholder="Cloudinary / Offer Letter URL"
                    value={offerUrlById[enr._id] ?? enr.onboarding?.offerLetterUrl ?? ""}
                    onChange={(e) =>
                      setOfferUrlById({ ...offerUrlById, [enr._id]: e.target.value })
                    }
                  />
                  <button onClick={() => saveOfferLetter(enr._id)} className="btn-secondary">
                    Save Offer Letter URL
                  </button>
                  {["admin", "hr"].includes(user?.role) && (
                    <button
                      onClick={() => verifyDocs(enr._id, !enr.onboarding?.documentsVerified)}
                      className="btn-primary"
                    >
                      {enr.onboarding?.documentsVerified ? "Verified ✓" : "Verify & Activate"}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

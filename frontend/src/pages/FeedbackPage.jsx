import React, { useEffect, useState } from "react";
import api, { getErrorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";

const ALLOWED_TYPES_BY_ROLE = {
  intern: [
    { value: "intern_to_mentor", label: "Intern → Mentor" },
    { value: "intern_to_company", label: "Intern → Company" },
    { value: "program_feedback", label: "Program Feedback" },
  ],
  mentor: [{ value: "mentor_to_intern", label: "Mentor → Intern" }],
  faculty: [{ value: "faculty_remark", label: "Faculty Remark" }],
  admin: [
    { value: "mentor_to_intern", label: "Mentor → Intern" },
    { value: "faculty_remark", label: "Faculty Remark" },
  ],
};

export default function FeedbackPage() {
  const { user } = useAuth();
  const [enrollments, setEnrollments] = useState([]);
  const [selectedEnrollment, setSelectedEnrollment] = useState("");
  const [view360, setView360] = useState(null);
  const [type, setType] = useState(ALLOWED_TYPES_BY_ROLE[user?.role]?.[0]?.value || "program_feedback");
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [replyById, setReplyById] = useState({});
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/enrollments").then((res) => {
      const list = res.data.enrollments || [];
      setEnrollments(list);
      if (list[0]) setSelectedEnrollment(list[0]._id);
    });
  }, []);

  const load360 = async (id) => {
    if (!id) return;
    try {
      const res = await api.get(`/feedback/360/${id}`);
      setView360(res.data);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  useEffect(() => {
    load360(selectedEnrollment);
  }, [selectedEnrollment]);

  const submitFeedback = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await api.post("/feedback", {
        enrollmentId: selectedEnrollment,
        type,
        rating: Number(rating),
        comment,
        isAnonymous: user?.role === "intern" ? isAnonymous : false,
      });
      setComment("");
      setIsAnonymous(false);
      load360(selectedEnrollment);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const addReply = async (id) => {
    const message = replyById[id];
    if (!message?.trim()) return;
    await api.post(`/feedback/${id}/reply`, { message });
    setReplyById({ ...replyById, [id]: "" });
    load360(selectedEnrollment);
  };

  const acknowledge = async (id) => {
    await api.patch(`/feedback/${id}/acknowledge`);
    load360(selectedEnrollment);
  };

  const roleTypes = ALLOWED_TYPES_BY_ROLE[user?.role] || [];
  const allGroups = view360?.grouped || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">360° Feedback</h1>
          {view360 && (
            <p className="text-sm text-slate-500">
              {view360.totalCount} feedback entries • Average Rating: {view360.averageRating}/5
            </p>
          )}
        </div>
        <select className="input max-w-xs" value={selectedEnrollment} onChange={(e) => setSelectedEnrollment(e.target.value)}>
          {enrollments.map((e) => (
            <option key={e._id} value={e._id}>{e.internId?.name} — {e.internshipId?.title}</option>
          ))}
        </select>
      </div>

      {error && <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-sm text-rose-700">{error}</div>}

      {roleTypes.length > 0 && selectedEnrollment && (
        <form onSubmit={submitFeedback} className="card p-5 space-y-3">
          <h2 className="font-semibold text-slate-900">Share Feedback</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select className="input" value={type} onChange={(e) => setType(e.target.value)}>
              {roleTypes.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
            <select className="input" value={rating} onChange={(e) => setRating(e.target.value)}>
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>{n} Stars</option>
              ))}
            </select>
          </div>
          <textarea
            required
            rows={2}
            className="input"
            placeholder="Write constructive feedback..."
            value={comment}
            onChange={(e) => setComment(e.target.value)}
          />
          {user?.role === "intern" && (
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={isAnonymous} onChange={(e) => setIsAnonymous(e.target.checked)} />
              Submit anonymously (your identity will not be stored or shown)
            </label>
          )}
          <button className="btn-primary">Submit Feedback</button>
        </form>
      )}

      <div className="space-y-4">
        {Object.entries(allGroups).map(([groupKey, items]) =>
          items.length === 0 ? null : (
            <div key={groupKey} className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {groupKey.replace(/_/g, " ")}
              </h3>
              {items.map((item) => (
                <div key={item._id} className="card p-4 space-y-3">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>
                      From:{" "}
                      <strong className="text-slate-800">
                        {item.isAnonymous ? "Anonymous" : item.fromUserId?.name || "User"}
                      </strong>{" "}
                      • Rating: {item.rating}/5
                    </span>
                    <div className="flex items-center gap-2">
                      {item.acknowledgedByIntern ? (
                        <span className="badge bg-emerald-50 text-emerald-700">Acknowledged ✓</span>
                      ) : (
                        user?.role === "intern" && (
                          <button onClick={() => acknowledge(item._id)} className="btn-secondary py-1 px-2 text-xs">
                            Acknowledge
                          </button>
                        )
                      )}
                    </div>
                  </div>
                  <p className="text-sm text-slate-800">{item.comment}</p>

                  {item.replies?.length > 0 && (
                    <div className="pl-3 border-l-2 border-slate-200 space-y-1.5">
                      {item.replies.map((rep) => (
                        <div key={rep._id} className="text-xs text-slate-600">
                          <strong className="text-slate-800">{rep.authorName} ({rep.authorRole}):</strong> {rep.message}
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex gap-2">
                    <input
                      className="input text-xs"
                      placeholder="Write a threaded reply..."
                      value={replyById[item._id] || ""}
                      onChange={(e) => setReplyById({ ...replyById, [item._id]: e.target.value })}
                    />
                    <button onClick={() => addReply(item._id)} className="btn-secondary text-xs">
                      Reply
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )
        )}
      </div>
    </div>
  );
}

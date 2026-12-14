import React, { useEffect, useState } from "react";
import api, { getErrorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function AttendancePage() {
  const { user } = useAuth();
  const [enrollments, setEnrollments] = useState([]);
  const [selectedEnrollment, setSelectedEnrollment] = useState("");
  const [records, setRecords] = useState([]);
  const [summary, setSummary] = useState(null);
  const [leaveForm, setLeaveForm] = useState({ date: "", leaveReason: "" });
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/enrollments").then((res) => {
      const list = res.data.enrollments || [];
      setEnrollments(list);
      if (list[0]) setSelectedEnrollment(list[0]._id);
    });
  }, []);

  const loadAttendance = async (enrollmentId) => {
    if (!enrollmentId) return;
    try {
      const [recRes, sumRes] = await Promise.all([
        api.get(`/attendance?enrollmentId=${enrollmentId}`),
        api.get(`/attendance/summary/${enrollmentId}`),
      ]);
      setRecords(recRes.data.records || []);
      setSummary(sumRes.data.summary);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  useEffect(() => {
    loadAttendance(selectedEnrollment);
  }, [selectedEnrollment]);

  const checkIn = async () => {
    setError("");
    try {
      await api.post("/attendance/check-in", { enrollmentId: selectedEnrollment });
      setMessage("Checked in for today");
      loadAttendance(selectedEnrollment);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const checkOut = async () => {
    setError("");
    try {
      await api.post("/attendance/check-out", { enrollmentId: selectedEnrollment });
      setMessage("Checked out for today");
      loadAttendance(selectedEnrollment);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const submitLeave = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await api.post("/attendance/leave", {
        enrollmentId: selectedEnrollment,
        ...leaveForm,
      });
      setLeaveForm({ date: "", leaveReason: "" });
      setMessage("Leave request submitted");
      loadAttendance(selectedEnrollment);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const reviewLeave = async (id, decision) => {
    try {
      await api.patch(`/attendance/${id}/leave-review`, { decision });
      loadAttendance(selectedEnrollment);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Attendance Tracking</h1>
        <select
          className="input max-w-xs"
          value={selectedEnrollment}
          onChange={(e) => setSelectedEnrollment(e.target.value)}
        >
          {enrollments.map((e) => (
            <option key={e._id} value={e._id}>
              {e.internId?.name} — {e.internshipId?.title}
            </option>
          ))}
        </select>
      </div>

      {message && <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-sm text-emerald-700">{message}</div>}
      {error && <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-sm text-rose-700">{error}</div>}

      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
          <div className="card p-3">
            <div className="text-xs text-slate-500">Attendance %</div>
            <div className="text-xl font-bold text-indigo-600">{summary.attendancePercent}%</div>
          </div>
          <div className="card p-3"><div className="text-xs text-slate-500">Present</div><div className="text-xl font-bold">{summary.present}</div></div>
          <div className="card p-3"><div className="text-xs text-slate-500">Late</div><div className="text-xl font-bold">{summary.late}</div></div>
          <div className="card p-3"><div className="text-xs text-slate-500">Half Day</div><div className="text-xl font-bold">{summary.half_day}</div></div>
          <div className="card p-3"><div className="text-xs text-slate-500">Leave</div><div className="text-xl font-bold">{summary.leave}</div></div>
          <div className="card p-3"><div className="text-xs text-slate-500">Absent</div><div className="text-xl font-bold">{summary.absent}</div></div>
        </div>
      )}

      {user?.role === "intern" && selectedEnrollment && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="card p-5 space-y-3">
            <h2 className="font-semibold text-slate-900">Daily Check-In / Out</h2>
            <div className="flex gap-3">
              <button onClick={checkIn} className="btn-primary">Check In Now</button>
              <button onClick={checkOut} className="btn-secondary">Check Out Now</button>
            </div>
          </div>

          <form onSubmit={submitLeave} className="card p-5 space-y-3">
            <h2 className="font-semibold text-slate-900">Request Leave</h2>
            <div className="flex gap-3">
              <input
                type="date"
                required
                className="input max-w-[180px]"
                value={leaveForm.date}
                onChange={(e) => setLeaveForm({ ...leaveForm, date: e.target.value })}
              />
              <input
                required
                className="input"
                placeholder="Reason for leave"
                value={leaveForm.leaveReason}
                onChange={(e) => setLeaveForm({ ...leaveForm, leaveReason: e.target.value })}
              />
              <button className="btn-primary shrink-0">Submit</button>
            </div>
          </form>
        </div>
      )}

      <div className="card p-5 overflow-x-auto">
        <h2 className="font-semibold text-slate-900 mb-3">Attendance Log</h2>
        <table className="w-full text-sm text-left">
          <thead className="text-xs uppercase text-slate-500 border-b">
            <tr>
              <th className="py-2 pr-4">Date</th>
              <th className="py-2 pr-4">Status</th>
              <th className="py-2 pr-4">Check In</th>
              <th className="py-2 pr-4">Check Out</th>
              <th className="py-2 pr-4">Leave / Notes</th>
              <th className="py-2">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {records.map((r) => (
              <tr key={r._id}>
                <td className="py-2.5 pr-4 font-medium">{r.date}</td>
                <td className="py-2.5 pr-4"><span className="badge bg-slate-100 text-slate-800">{r.status}</span></td>
                <td className="py-2.5 pr-4">{r.checkIn ? new Date(r.checkIn).toLocaleTimeString() : "—"}</td>
                <td className="py-2.5 pr-4">{r.checkOut ? new Date(r.checkOut).toLocaleTimeString() : "—"}</td>
                <td className="py-2.5 pr-4 text-slate-600">
                  {r.leaveReason ? `${r.leaveReason} (${r.leaveStatus})` : r.notes || "—"}
                </td>
                <td className="py-2.5">
                  {["admin", "mentor"].includes(user?.role) && r.leaveStatus === "pending" && (
                    <div className="flex gap-2">
                      <button onClick={() => reviewLeave(r._id, "approved")} className="btn-primary py-1 px-2 text-xs">Approve</button>
                      <button onClick={() => reviewLeave(r._id, "rejected")} className="btn-secondary py-1 px-2 text-xs">Reject</button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

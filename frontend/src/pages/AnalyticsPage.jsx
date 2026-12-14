import React, { useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function AnalyticsPage() {
  const { user } = useAuth();
  const [enrollments, setEnrollments] = useState([]);
  const [selectedEnrollment, setSelectedEnrollment] = useState("");
  const [perf, setPerf] = useState(null);
  const [mentors, setMentors] = useState([]);
  const [departments, setDepartments] = useState([]);

  useEffect(() => {
    api.get("/enrollments").then((res) => {
      const list = res.data.enrollments || [];
      setEnrollments(list);
      if (list[0]) setSelectedEnrollment(list[0]._id);
    });

    if (["admin", "faculty"].includes(user?.role)) {
      Promise.all([api.get("/analytics/mentors"), api.get("/analytics/departments")]).then(
        ([mRes, dRes]) => {
          setMentors(mRes.data.mentors || []);
          setDepartments(dRes.data.departments || []);
        }
      );
    }
  }, [user?.role]);

  useEffect(() => {
    if (!selectedEnrollment) return;
    api.get(`/analytics/performance/${selectedEnrollment}`).then((res) => setPerf(res.data));
  }, [selectedEnrollment]);

  const exportCsv = async () => {
    const res = await api.get("/analytics/export?format=csv", { responseType: "blob" });
    const url = URL.createObjectURL(res.data);
    const link = document.createElement("a");
    link.href = url;
    link.download = "internship-report.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Analytics & Reporting</h1>
        <div className="flex gap-2">
          <select className="input max-w-xs" value={selectedEnrollment} onChange={(e) => setSelectedEnrollment(e.target.value)}>
            {enrollments.map((e) => (
              <option key={e._id} value={e._id}>{e.internId?.name} — {e.internshipId?.title}</option>
            ))}
          </select>
          <button onClick={exportCsv} className="btn-primary shrink-0">
            Export CSV
          </button>
        </div>
      </div>

      {perf && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="card p-5">
            <h2 className="font-semibold text-slate-900 mb-3">Evaluation Score Trend</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={perf.trend || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="type" />
                  <YAxis domain={[0, 100]} />
                  <Tooltip />
                  <Line type="monotone" dataKey="totalScore" stroke="#4f46e5" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card p-5">
            <h2 className="font-semibold text-slate-900 mb-3">Task Pipeline</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={[
                    { status: "To-Do", count: perf.taskStats?.todo || 0 },
                    { status: "In Progress", count: perf.taskStats?.in_progress || 0 },
                    { status: "Submitted", count: perf.taskStats?.submitted || 0 },
                    { status: "Reviewed", count: perf.taskStats?.reviewed || 0 },
                  ]}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="status" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#0ea5e9" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {mentors.length > 0 && (
        <div className="card p-5">
          <h2 className="font-semibold text-slate-900 mb-3">Mentor Workload & Average Score</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase text-slate-500 border-b">
                <tr>
                  <th className="py-2 pr-4">Mentor</th>
                  <th className="py-2 pr-4">Assigned Interns</th>
                  <th className="py-2 pr-4">Evaluations Submitted</th>
                  <th className="py-2">Avg Score Given</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {mentors.map((m) => (
                  <tr key={m.mentorId}>
                    <td className="py-2 pr-4 font-medium">{m.mentorName}</td>
                    <td className="py-2 pr-4">{m.internCount}</td>
                    <td className="py-2 pr-4">{m.evaluationCount}</td>
                    <td className="py-2">{m.avgScoreGiven}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {departments.length > 0 && (
        <div className="card p-5">
          <h2 className="font-semibold text-slate-900 mb-3">Enrollments by Department</h2>
          <div className="flex flex-wrap gap-3">
            {departments.map((d) => (
              <div key={d.name} className="rounded-lg border border-slate-200 px-4 py-2 text-sm">
                <span className="font-medium">{d.name}:</span> {d.count}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

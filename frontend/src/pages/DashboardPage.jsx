import React, { useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function DashboardPage() {
  const { user } = useAuth();
  const [overview, setOverview] = useState(null);

  useEffect(() => {
    api
      .get("/analytics/overview")
      .then((res) => setOverview(res.data))
      .catch(() => setOverview(null));
  }, []);

  const totals = overview?.totals || {};
  const att = overview?.attendanceBreakdown || {};

  const attendanceChartData = [
    { name: "Present", count: att.present || 0 },
    { name: "Late", count: att.late || 0 },
    { name: "Half Day", count: att.half_day || 0 },
    { name: "Leave", count: att.leave || 0 },
    { name: "Absent", count: att.absent || 0 },
  ];

  const cards = [
    { label: "Active Enrollments", value: totals.activeEnrollments ?? 0 },
    { label: "Task Completion Rate", value: `${totals.taskCompletionRate ?? 0}%` },
    { label: "Attendance Rate", value: `${totals.attendancePercent ?? 0}%` },
    { label: "Avg Evaluation Score", value: `${totals.averageEvaluationScore ?? 0}%` },
    { label: "Certificates Issued", value: totals.certificatesIssued ?? 0 },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Welcome, {user?.name}</h1>
        <p className="text-sm text-slate-500 mt-1">
          Role-scoped overview across enrollments, attendance, tasks, and evaluations.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {cards.map((c) => (
          <div key={c.label} className="card p-4">
            <div className="text-xs font-medium text-slate-500">{c.label}</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{c.value}</div>
          </div>
        ))}
      </div>

      <div className="card p-6">
        <h2 className="text-base font-semibold text-slate-900 mb-4">Attendance Breakdown</h2>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={attendanceChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="name" />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="count" fill="#4f46e5" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

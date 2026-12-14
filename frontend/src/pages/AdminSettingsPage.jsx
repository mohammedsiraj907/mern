import React, { useEffect, useState } from "react";
import api, { getErrorMessage } from "../api/client";

export default function AdminSettingsPage() {
  const [users, setUsers] = useState([]);
  const [settings, setSettings] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [newUser, setNewUser] = useState({ name: "", email: "", password: "", role: "mentor", department: "" });
  const [rubricName, setRubricName] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadAll = async () => {
    try {
      const [uRes, sRes, aRes] = await Promise.all([
        api.get("/users"),
        api.get("/settings"),
        api.get("/settings/audit-logs?limit=50"),
      ]);
      setUsers(uRes.data.users || []);
      setSettings(sRes.data.settings);
      setAuditLogs(aRes.data.logs || []);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const createUser = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await api.post("/users", newUser);
      setNewUser({ name: "", email: "", password: "", role: "mentor", department: "" });
      setMessage("User created");
      loadAll();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const saveSettings = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await api.put("/settings", {
        activeAcademicTerm: settings.activeAcademicTerm,
        minAttendancePercent: Number(settings.minAttendancePercent),
        minPassingScore: Number(settings.minPassingScore),
      });
      setMessage("Settings updated");
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const createQuickRubric = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await api.post("/rubrics", {
        name: rubricName,
        academicTerm: settings?.activeAcademicTerm || "2026-2027",
        criteria: [
          { name: "Technical Skills", weight: 40, maxScore: 10 },
          { name: "Communication", weight: 20, maxScore: 10 },
          { name: "Punctuality", weight: 20, maxScore: 10 },
          { name: "Teamwork & Initiative", weight: 20, maxScore: 10 },
        ],
      });
      setRubricName("");
      setMessage("Rubric template added");
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Admin Settings & Governance</h1>

      {message && <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-sm text-emerald-700">{message}</div>}
      {error && <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-sm text-rose-700">{error}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={createUser} className="card p-5 space-y-3">
          <h2 className="font-semibold text-slate-900">Create User / Assign Role</h2>
          <div className="grid grid-cols-2 gap-3">
            <input required className="input" placeholder="Full name" value={newUser.name} onChange={(e) => setNewUser({ ...newUser, name: e.target.value })} />
            <input required type="email" className="input" placeholder="Email" value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <input required type="password" minLength={8} className="input" placeholder="Password" value={newUser.password} onChange={(e) => setNewUser({ ...newUser, password: e.target.value })} />
            <select className="input" value={newUser.role} onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}>
              <option value="intern">Intern</option>
              <option value="mentor">Mentor</option>
              <option value="faculty">Faculty</option>
              <option value="hr">HR Rep</option>
              <option value="admin">Admin</option>
            </select>
            <input className="input" placeholder="Department" value={newUser.department} onChange={(e) => setNewUser({ ...newUser, department: e.target.value })} />
          </div>
          <button className="btn-primary">Create User</button>
        </form>

        {settings && (
          <div className="space-y-4">
            <form onSubmit={saveSettings} className="card p-5 space-y-3">
              <h2 className="font-semibold text-slate-900">Eligibility & Academic Term</h2>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs text-slate-500">Academic Term</label>
                  <input className="input" value={settings.activeAcademicTerm} onChange={(e) => setSettings({ ...settings, activeAcademicTerm: e.target.value })} />
                </div>
                <div>
                  <label className="text-xs text-slate-500">Min Attendance %</label>
                  <input type="number" className="input" value={settings.minAttendancePercent} onChange={(e) => setSettings({ ...settings, minAttendancePercent: e.target.value })} />
                </div>
                <div>
                  <label className="text-xs text-slate-500">Min Passing Score %</label>
                  <input type="number" className="input" value={settings.minPassingScore} onChange={(e) => setSettings({ ...settings, minPassingScore: e.target.value })} />
                </div>
              </div>
              <button className="btn-primary">Save Policy</button>
            </form>

            <form onSubmit={createQuickRubric} className="card p-5 flex gap-2">
              <input required className="input" placeholder="New rubric template name" value={rubricName} onChange={(e) => setRubricName(e.target.value)} />
              <button className="btn-secondary shrink-0">Add Rubric</button>
            </form>
          </div>
        )}
      </div>

      <div className="card p-5 overflow-x-auto">
        <h2 className="font-semibold text-slate-900 mb-3">Users ({users.length})</h2>
        <table className="w-full text-sm text-left">
          <thead className="text-xs uppercase text-slate-500 border-b">
            <tr>
              <th className="py-2 pr-4">Name</th>
              <th className="py-2 pr-4">Email</th>
              <th className="py-2 pr-4">Role</th>
              <th className="py-2">Department</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u) => (
              <tr key={u._id}>
                <td className="py-2 pr-4 font-medium">{u.name}</td>
                <td className="py-2 pr-4">{u.email}</td>
                <td className="py-2 pr-4"><span className="badge bg-indigo-50 text-indigo-700">{u.role}</span></td>
                <td className="py-2">{u.department || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card p-5 overflow-x-auto">
        <h2 className="font-semibold text-slate-900 mb-3">Recent Audit Logs</h2>
        <table className="w-full text-xs text-left">
          <thead className="uppercase text-slate-500 border-b">
            <tr>
              <th className="py-2 pr-4">Time</th>
              <th className="py-2 pr-4">User</th>
              <th className="py-2 pr-4">Action</th>
              <th className="py-2">Entity</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {auditLogs.map((l) => (
              <tr key={l._id}>
                <td className="py-2 pr-4">{new Date(l.timestamp).toLocaleString()}</td>
                <td className="py-2 pr-4">{l.userId?.email || "System"}</td>
                <td className="py-2 pr-4 font-medium">{l.action}</td>
                <td className="py-2">{l.entity}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

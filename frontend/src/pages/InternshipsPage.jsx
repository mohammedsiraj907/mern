import React, { useEffect, useState } from "react";
import api, { getErrorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function InternshipsPage() {
  const { user } = useAuth();
  const [internships, setInternships] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [myApps, setMyApps] = useState([]);
  const [selectedApps, setSelectedApps] = useState([]);
  const [selectedInternshipTitle, setSelectedInternshipTitle] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [companyForm, setCompanyForm] = useState({ name: "", industry: "", contactEmail: "" });
  const [postForm, setPostForm] = useState({
    companyId: "",
    title: "",
    description: "",
    location: "Remote",
    stipend: "Unpaid",
    startDate: "",
    endDate: "",
    capacity: 5,
  });

  const loadData = async () => {
    try {
      const [intRes, compRes] = await Promise.all([api.get("/internships"), api.get("/companies")]);
      setInternships(intRes.data.internships || []);
      setCompanies(compRes.data.companies || []);
      if (user?.role === "intern") {
        const appRes = await api.get("/internships/applications/my");
        setMyApps(appRes.data.applications || []);
      }
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const createCompany = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await api.post("/companies", companyForm);
      setCompanyForm({ name: "", industry: "", contactEmail: "" });
      setMessage("Company added");
      loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const createInternship = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await api.post("/internships", { ...postForm, capacity: Number(postForm.capacity) });
      setPostForm({
        companyId: "",
        title: "",
        description: "",
        location: "Remote",
        stipend: "Unpaid",
        startDate: "",
        endDate: "",
        capacity: 5,
      });
      setMessage("Internship posting created");
      loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const applyToInternship = async (id) => {
    setError("");
    try {
      await api.post(`/internships/${id}/apply`, { coverNote: "Excited to contribute." });
      setMessage("Application submitted");
      loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const viewApplications = async (item) => {
    setError("");
    try {
      const res = await api.get(`/internships/${item._id}/applications`);
      setSelectedApps(res.data.applications || []);
      setSelectedInternshipTitle(item.title);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const reviewApplication = async (appId, status) => {
    try {
      await api.patch(`/internships/applications/${appId}/review`, { status });
      setMessage(`Application ${status}`);
      setSelectedApps((prev) =>
        prev.map((a) => (a._id === appId ? { ...a, status } : a))
      );
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const toggleOpen = async (id) => {
    try {
      await api.patch(`/internships/${id}`, { status: "open" });
      loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Companies & Internships</h1>

      {message && <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-sm text-emerald-700">{message}</div>}
      {error && <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-sm text-rose-700">{error}</div>}

      {["admin", "hr"].includes(user?.role) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={createCompany} className="card p-5 space-y-3">
            <h2 className="font-semibold text-slate-900">Add Partner Company</h2>
            <input
              required
              className="input"
              placeholder="Company Name"
              value={companyForm.name}
              onChange={(e) => setCompanyForm({ ...companyForm, name: e.target.value })}
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                className="input"
                placeholder="Industry"
                value={companyForm.industry}
                onChange={(e) => setCompanyForm({ ...companyForm, industry: e.target.value })}
              />
              <input
                type="email"
                className="input"
                placeholder="Contact Email"
                value={companyForm.contactEmail}
                onChange={(e) => setCompanyForm({ ...companyForm, contactEmail: e.target.value })}
              />
            </div>
            <button className="btn-primary">Create Company</button>
          </form>

          <form onSubmit={createInternship} className="card p-5 space-y-3">
            <h2 className="font-semibold text-slate-900">Post Internship</h2>
            <select
              required
              className="input"
              value={postForm.companyId}
              onChange={(e) => setPostForm({ ...postForm, companyId: e.target.value })}
            >
              <option value="">Select Company</option>
              {companies.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              required
              className="input"
              placeholder="Role Title (e.g. Full-Stack Intern)"
              value={postForm.title}
              onChange={(e) => setPostForm({ ...postForm, title: e.target.value })}
            />
            <textarea
              required
              rows={2}
              className="input"
              placeholder="Description & expectations"
              value={postForm.description}
              onChange={(e) => setPostForm({ ...postForm, description: e.target.value })}
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="date"
                required
                className="input"
                value={postForm.startDate}
                onChange={(e) => setPostForm({ ...postForm, startDate: e.target.value })}
              />
              <input
                type="date"
                required
                className="input"
                value={postForm.endDate}
                onChange={(e) => setPostForm({ ...postForm, endDate: e.target.value })}
              />
            </div>
            <button className="btn-primary">Publish Posting</button>
          </form>
        </div>
      )}

      <div className="card p-5">
        <h2 className="font-semibold text-slate-900 mb-4">Internship Postings</h2>
        <div className="space-y-3">
          {internships.map((item) => (
            <div
              key={item._id}
              className="border border-slate-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-900">{item.title}</span>
                  <span className="badge bg-indigo-50 text-indigo-700">{item.status}</span>
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  {item.companyId?.name} • {item.location} • {item.stipend}
                </div>
                <p className="text-sm text-slate-600 mt-1">{item.description}</p>
              </div>
              <div className="flex gap-2 shrink-0">
                {user?.role === "intern" && (
                  <button onClick={() => applyToInternship(item._id)} className="btn-primary">
                    Apply
                  </button>
                )}
                {user?.role === "admin" && item.status !== "open" && (
                  <button onClick={() => toggleOpen(item._id)} className="btn-secondary">
                    Approve & Open
                  </button>
                )}
                {["admin", "hr"].includes(user?.role) && (
                  <button onClick={() => viewApplications(item)} className="btn-secondary">
                    Applications
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {selectedApps.length > 0 && (
        <div className="card p-5">
          <h2 className="font-semibold text-slate-900 mb-3">
            Applications for {selectedInternshipTitle}
          </h2>
          <div className="space-y-2">
            {selectedApps.map((app) => (
              <div key={app._id} className="flex items-center justify-between border border-slate-200 rounded-lg p-3">
                <div>
                  <div className="font-medium text-slate-900">{app.internId?.name}</div>
                  <div className="text-xs text-slate-500">
                    {app.internId?.email} • Status: {app.status}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => reviewApplication(app._id, "approved")} className="btn-primary">
                    Approve & Enroll
                  </button>
                  <button onClick={() => reviewApplication(app._id, "rejected")} className="btn-secondary">
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {user?.role === "intern" && myApps.length > 0 && (
        <div className="card p-5">
          <h2 className="font-semibold text-slate-900 mb-3">My Applications</h2>
          <div className="space-y-2">
            {myApps.map((a) => (
              <div key={a._id} className="flex items-center justify-between border border-slate-200 rounded-lg p-3 text-sm">
                <div>
                  <div className="font-medium">{a.internshipId?.title}</div>
                  <div className="text-xs text-slate-500">{a.internshipId?.companyId?.name}</div>
                </div>
                <span className="badge bg-slate-100 text-slate-700">{a.status}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

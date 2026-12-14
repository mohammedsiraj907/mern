import React, { useEffect, useState } from "react";
import api, { getErrorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function CertificatesPage() {
  const { user } = useAuth();
  const [enrollments, setEnrollments] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [eligibilityById, setEligibilityById] = useState({});
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadData = async () => {
    try {
      const [eRes, cRes] = await Promise.all([api.get("/enrollments"), api.get("/certificates")]);
      setEnrollments(eRes.data.enrollments || []);
      setCertificates(cRes.data.certificates || []);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const checkEligibility = async (enrollmentId) => {
    try {
      const res = await api.get(`/certificates/eligibility/${enrollmentId}`);
      setEligibilityById({ ...eligibilityById, [enrollmentId]: res.data });
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const generateCertificate = async (enrollmentId) => {
    setError("");
    try {
      await api.post(`/certificates/generate/${enrollmentId}`);
      setMessage("Certificate issued successfully");
      loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const downloadPdf = async (certId) => {
    const res = await api.get(`/certificates/${certId}/pdf`, { responseType: "blob" });
    const url = URL.createObjectURL(res.data);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${certId}.pdf`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Certificates & Completion</h1>

      {message && <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-sm text-emerald-700">{message}</div>}
      {error && <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-sm text-rose-700">{error}</div>}

      <div className="card p-5 space-y-3">
        <h2 className="font-semibold text-slate-900">Eligibility Check & Issuance</h2>
        {enrollments.map((enr) => {
          const elig = eligibilityById[enr._id];
          return (
            <div key={enr._id} className="border border-slate-200 rounded-lg p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-medium text-slate-900">{enr.internId?.name} — {enr.internshipId?.title}</div>
                  <div className="text-xs text-slate-500">{enr.companyId?.name}</div>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => checkEligibility(enr._id)} className="btn-secondary">
                    Check Eligibility
                  </button>
                  {user?.role === "admin" && (
                    <button onClick={() => generateCertificate(enr._id)} className="btn-primary">
                      Issue Certificate
                    </button>
                  )}
                </div>
              </div>
              {elig && (
                <div className={`text-xs rounded-lg p-2 ${elig.eligible ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
                  Attendance: {elig.attendancePercent}% (min {elig.minAttendancePercent}%) • Score: {elig.finalScore}% (min {elig.minPassingScore}%) •{" "}
                  {elig.eligible ? "Eligible ✓" : elig.reasons.join("; ")}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="card p-5 space-y-3">
        <h2 className="font-semibold text-slate-900">Issued Certificates</h2>
        {certificates.length === 0 ? (
          <div className="text-sm text-slate-500">No certificates issued yet.</div>
        ) : (
          certificates.map((c) => (
            <div key={c._id} className="flex flex-wrap items-center justify-between gap-3 border border-slate-200 rounded-lg p-4">
              <div>
                <div className="font-semibold text-slate-900">{c.certId}</div>
                <div className="text-xs text-slate-500">
                  {c.internId?.name} • {c.enrollmentId?.internshipId?.title} • Score {c.finalScore}% ({c.grade})
                </div>
              </div>
              <button onClick={() => downloadPdf(c.certId)} className="btn-primary">
                Download PDF
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

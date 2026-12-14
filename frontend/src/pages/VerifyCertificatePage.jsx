import React, { useState } from "react";
import { Link } from "react-router-dom";
import api, { getErrorMessage } from "../api/client";

export default function VerifyCertificatePage() {
  const [certId, setCertId] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const handleVerify = async (e) => {
    e.preventDefault();
    setError("");
    setResult(null);
    try {
      const res = await api.get(`/certificates/verify/${certId.trim()}`);
      setResult(res.data.certificate);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
      <div className="card w-full max-w-lg p-8">
        <h1 className="text-2xl font-bold text-slate-900">Verify Internship Certificate</h1>
        <p className="text-sm text-slate-500 mt-1">
          Enter a Certificate ID (e.g., CERT-2026-XXXXXX) to confirm authenticity.
        </p>

        <form onSubmit={handleVerify} className="mt-6 flex gap-2">
          <input
            required
            className="input"
            placeholder="CERT-2026-..."
            value={certId}
            onChange={(e) => setCertId(e.target.value)}
          />
          <button type="submit" className="btn-primary shrink-0">
            Verify
          </button>
        </form>

        {error && (
          <div className="mt-4 rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-sm text-rose-700">
            {error}
          </div>
        )}

        {result && (
          <div className="mt-6 rounded-xl bg-emerald-50 border border-emerald-200 p-4 space-y-2 text-sm">
            <div className="font-semibold text-emerald-800">Valid Certificate</div>
            <div><span className="text-slate-500">Intern:</span> {result.internName}</div>
            <div><span className="text-slate-500">Company:</span> {result.company}</div>
            <div><span className="text-slate-500">Internship:</span> {result.internshipTitle}</div>
            <div>
              <span className="text-slate-500">Score & Grade:</span> {result.finalScore}% ({result.grade})
            </div>
            <div>
              <span className="text-slate-500">Attendance:</span> {result.attendancePercent}%
            </div>
          </div>
        )}

        <div className="mt-6 text-sm">
          <Link to="/login" className="text-indigo-600 hover:underline">
            Back to login
          </Link>
        </div>
      </div>
    </div>
  );
}

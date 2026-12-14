import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Layout from "./components/Layout";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import VerifyCertificatePage from "./pages/VerifyCertificatePage";
import DashboardPage from "./pages/DashboardPage";
import InternshipsPage from "./pages/InternshipsPage";
import EnrollmentsPage from "./pages/EnrollmentsPage";
import AttendancePage from "./pages/AttendancePage";
import TasksPage from "./pages/TasksPage";
import ReportsPage from "./pages/ReportsPage";
import EvaluationsPage from "./pages/EvaluationsPage";
import FeedbackPage from "./pages/FeedbackPage";
import AnalyticsPage from "./pages/AnalyticsPage";
import CertificatesPage from "./pages/CertificatesPage";
import AdminSettingsPage from "./pages/AdminSettingsPage";

function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="p-8 text-center text-slate-500">Loading session...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/verify" element={<VerifyCertificatePage />} />

          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route index element={<DashboardPage />} />
            <Route path="internships" element={<InternshipsPage />} />
            <Route path="enrollments" element={<EnrollmentsPage />} />
            <Route path="attendance" element={<AttendancePage />} />
            <Route path="tasks" element={<TasksPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="evaluations" element={<EvaluationsPage />} />
            <Route path="feedback" element={<FeedbackPage />} />
            <Route
              path="analytics"
              element={
                <ProtectedRoute roles={["admin", "mentor", "faculty"]}>
                  <AnalyticsPage />
                </ProtectedRoute>
              }
            />
            <Route path="certificates" element={<CertificatesPage />} />
            <Route
              path="admin"
              element={
                <ProtectedRoute roles={["admin"]}>
                  <AdminSettingsPage />
                </ProtectedRoute>
              }
            />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

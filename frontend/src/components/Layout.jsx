import React, { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Award,
  BarChart3,
  Bell,
  Briefcase,
  CalendarCheck,
  CheckSquare,
  ClipboardCheck,
  FileText,
  LayoutDashboard,
  LogOut,
  MessageSquareHeart,
  Settings,
  Users,
} from "lucide-react";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";

const NAV_ITEMS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, roles: ["admin", "mentor", "faculty", "intern", "hr"] },
  { to: "/internships", label: "Internships", icon: Briefcase, roles: ["admin", "hr", "intern"] },
  { to: "/enrollments", label: "Enrollments & Onboarding", icon: Users, roles: ["admin", "mentor", "faculty", "intern", "hr"] },
  { to: "/attendance", label: "Attendance", icon: CalendarCheck, roles: ["admin", "mentor", "faculty", "intern"] },
  { to: "/tasks", label: "Tasks & Submissions", icon: CheckSquare, roles: ["admin", "mentor", "faculty", "intern"] },
  { to: "/reports", label: "Progress Reports", icon: FileText, roles: ["admin", "mentor", "faculty", "intern"] },
  { to: "/evaluations", label: "Evaluations", icon: ClipboardCheck, roles: ["admin", "mentor", "faculty", "intern"] },
  { to: "/feedback", label: "360° Feedback", icon: MessageSquareHeart, roles: ["admin", "mentor", "faculty", "intern"] },
  { to: "/analytics", label: "Analytics", icon: BarChart3, roles: ["admin", "mentor", "faculty"] },
  { to: "/certificates", label: "Certificates", icon: Award, roles: ["admin", "mentor", "faculty", "intern"] },
  { to: "/admin", label: "Admin Settings", icon: Settings, roles: ["admin"] },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);

  const loadNotifications = async () => {
    try {
      const res = await api.get("/notifications");
      setNotifications(res.data.notifications || []);
      setUnreadCount(res.data.unreadCount || 0);
    } catch {
      // Ignore transient notification fetch failures
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const markAllRead = async () => {
    await api.patch("/notifications/read-all");
    loadNotifications();
  };

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const visibleNav = NAV_ITEMS.filter((item) => item.roles.includes(user?.role));

  return (
    <div className="min-h-screen flex bg-slate-50">
      <aside className="w-64 bg-slate-900 text-slate-100 flex flex-col shrink-0">
        <div className="px-5 py-5 border-b border-slate-800">
          <div className="text-lg font-bold tracking-tight text-white">InternTrack</div>
          <div className="text-xs text-slate-400 mt-0.5">Monitoring & Evaluation</div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition ${
                    isActive
                      ? "bg-indigo-600 text-white"
                      : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800">
          <div className="text-sm font-medium text-white truncate">{user?.name}</div>
          <div className="text-xs text-indigo-300 uppercase tracking-wider mt-0.5">
            {user?.role}
          </div>
          <button
            onClick={handleLogout}
            className="mt-3 w-full flex items-center justify-center gap-2 rounded-lg bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700 transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 bg-white border-b border-slate-200 px-6 flex items-center justify-between">
          <div className="text-sm text-slate-500">
            Signed in as <span className="font-medium text-slate-900">{user?.email}</span>
          </div>

          <div className="relative">
            <button
              onClick={() => setNotifOpen((prev) => !prev)}
              className="relative p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Notifications"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 h-4 min-w-[16px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl border border-slate-200 shadow-lg z-30 p-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <span className="text-sm font-semibold">Notifications</span>
                  <button
                    onClick={markAllRead}
                    className="text-xs text-indigo-600 hover:underline"
                  >
                    Mark all read
                  </button>
                </div>
                <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 mt-1">
                  {notifications.length === 0 ? (
                    <div className="py-6 text-center text-xs text-slate-500">
                      No notifications yet
                    </div>
                  ) : (
                    notifications.slice(0, 10).map((n) => (
                      <div
                        key={n._id}
                        className={`py-2.5 text-xs ${n.isRead ? "opacity-60" : "font-medium"}`}
                      >
                        <div className="text-slate-900">{n.title}</div>
                        <div className="text-slate-600 mt-0.5">{n.message}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-6 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

import { useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import {
  Activity,
  Bot,
  ChevronRight,
  Clock,
  FileSearch,
  FileText,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Network,
  ShieldCheck,
  UserCircle,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

const ACTIVE_NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/cases", label: "Investigations", icon: FolderKanban, end: false },
  { to: "/profile", label: "My Profile", icon: UserCircle, end: true },
];

const UPCOMING_NAV = [
  { label: "Evidence Analyzer", icon: FileSearch, phase: "Phase 3" },
  { label: "Timeline", icon: Clock, phase: "Phase 3" },
  { label: "Evidence Graph", icon: Network, phase: "Phase 3" },
  { label: "ML Analysis", icon: Activity, phase: "Phase 4" },
  { label: "AI Investigator", icon: Bot, phase: "Phase 4" },
  { label: "Reports", icon: FileText, phase: "Phase 5" },
];

export default function AppShell() {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const initials = (user?.name || "U")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0B1221] text-slate-200 border-r border-slate-800/80">
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800/80">
        <Link to="/" className="flex items-center gap-3 group">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 shadow-lg shadow-blue-900/40 flex items-center justify-center transition-transform duration-200 group-hover:scale-105">
            <ShieldCheck className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-wider text-white">FORENSIQ</div>
            <div className="text-[11px] text-slate-400">Digital Forensics Suite</div>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
        <div className="space-y-1">
          <div className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
            Core Workspace
          </div>
          {ACTIVE_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
                    isActive
                      ? "bg-blue-600 text-white shadow-md shadow-blue-950/50 translate-x-0.5"
                      : "text-slate-300 hover:bg-[#131F38] hover:text-white hover:translate-x-0.5"
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </div>

        <div className="space-y-1">
          <div className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
            Analysis Modules
          </div>
          {UPCOMING_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-500 cursor-not-allowed select-none"
              >
                <div className="flex items-center gap-3">
                  <Icon className="w-4 h-4 shrink-0 text-slate-600" />
                  <span>{item.label}</span>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-800/80 text-slate-400 border border-slate-700/60">
                  {item.phase}
                </span>
              </div>
            );
          })}
        </div>
      </nav>

      <div className="p-4 border-t border-slate-800/80 bg-[#080E1A] space-y-3">
        <Link
          to="/profile"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-3 p-2 -mx-2 rounded-xl hover:bg-[#131F38] transition-colors group"
        >
          <div className="w-9 h-9 rounded-full bg-[#131F38] border border-slate-700 flex items-center justify-center text-xs font-bold text-blue-300 shrink-0 group-hover:border-blue-500/60 transition-colors">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-white truncate group-hover:text-blue-300 transition-colors">
              {user?.name}
            </div>
            <div className="text-[11px] text-slate-400 truncate">{user?.email}</div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-blue-300 transition-transform group-hover:translate-x-0.5 shrink-0" />
        </Link>

        <button
          type="button"
          onClick={logout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 bg-[#131F38] hover:bg-slate-800 hover:text-white active:scale-[0.98] border border-slate-700/70 transition-all"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F3F6FB] text-slate-900">
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">{sidebarContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex animate-fade-in">
          <div className="w-64 h-full animate-slide-in-left">{sidebarContent}</div>
          <div className="flex-1 bg-slate-900/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <div className="lg:hidden px-4 pt-3">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 shadow-sm hover:bg-slate-50 transition-colors text-xs font-semibold"
          >
            <Menu className="w-4 h-4" />
            <span>Menu</span>
          </button>
        </div>

        <main className="flex-1 p-4 sm:p-5 lg:p-6 max-w-6xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

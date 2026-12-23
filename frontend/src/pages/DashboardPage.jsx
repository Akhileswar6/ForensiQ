import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FolderKanban,
  Plus,
  Server,
  Shield,
} from "lucide-react";
import apiClient, { extractErrorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useCaseContext } from "../context/CaseContext";
import CreateCaseModal from "../components/CreateCaseModal";
import StatusBadge from "../components/StatusBadge";

function AnimatedNumber({ value }) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const target = Number(value) || 0;
    if (target === 0) {
      setDisplay(0);
      return;
    }
    let frameId;
    const duration = 380;
    const start = performance.now();
    const tick = (now) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(target * eased));
      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };
    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [value]);

  return <span>{display}</span>;
}

export default function DashboardPage() {
  const { user, isAdmin } = useAuth();
  const { setActiveCase } = useCaseContext();
  const navigate = useNavigate();

  const [cases, setCases] = useState([]);
  const [total, setTotal] = useState(0);
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [casesRes, healthRes] = await Promise.all([
        apiClient.get("/cases", { params: { limit: 200, offset: 0 } }),
        apiClient.get("/health").catch(() => ({ data: { status: "unreachable" } })),
      ]);
      setCases(casesRes.data.items || []);
      setTotal(casesRes.data.total ?? 0);
      setHealth(healthRes.data);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load dashboard data"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const stats = useMemo(() => {
    const openCount = cases.filter((c) => c.status === "open").length;
    const inProgressCount = cases.filter((c) => c.status === "in_progress").length;
    const closedCount = cases.filter((c) => c.status === "closed" || c.status === "archived").length;
    const highCriticalCount = cases.filter(
      (c) => c.priority === "high" || c.priority === "critical"
    ).length;
    return { openCount, inProgressCount, closedCount, highCriticalCount };
  }, [cases]);

  const handleCreated = (newCase) => {
    setActiveCase(newCase);
    loadDashboard();
  };

  const openCase = (item) => {
    setActiveCase(item);
    navigate(`/cases/${item.id}`);
  };

  const kpiCards = [
    {
      label: "Accessible Cases",
      value: total,
      hint: isAdmin ? "All system cases (admin)" : "Assigned memberships",
      icon: FolderKanban,
      iconWrap: "bg-blue-50 text-blue-600 border-blue-100",
    },
    {
      label: "Open Cases",
      value: stats.openCount,
      hint: "Awaiting triage or ingestion",
      icon: Clock,
      iconWrap: "bg-sky-50 text-sky-600 border-sky-100",
    },
    {
      label: "In Progress",
      value: stats.inProgressCount,
      hint: "Active investigations",
      icon: CheckCircle2,
      iconWrap: "bg-amber-50 text-amber-600 border-amber-100",
    },
    {
      label: "High / Critical",
      value: stats.highCriticalCount,
      hint: "Escalated incident priority",
      icon: AlertTriangle,
      iconWrap: "bg-rose-50 text-rose-600 border-rose-100",
    },
  ];

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Investigation Dashboard
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Welcome back, <span className="font-semibold text-slate-800">{user?.name}</span> — live operational metrics from PostgreSQL
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 active:scale-[0.98] shadow-sm shadow-blue-600/20 transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>New Investigation</span>
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm font-medium text-rose-700 animate-fade-up">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className={`rounded-2xl bg-white border border-slate-200/80 p-5 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 animate-fade-up stagger-${idx + 1}`}
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {card.label}
                </span>
                <div className={`w-9 h-9 rounded-xl border flex items-center justify-center ${card.iconWrap}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
                {loading ? (
                  <span className="inline-block h-8 w-14 rounded-lg bg-slate-200 animate-pulse" />
                ) : (
                  <AnimatedNumber value={card.value} />
                )}
              </div>
              <div className="text-xs text-slate-500 mt-1">{card.hint}</div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-2xl bg-white border border-slate-200/80 shadow-sm overflow-hidden animate-fade-up stagger-2">
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Recent Investigations</h2>
              <p className="text-xs text-slate-500">Click any case to open its workspace</p>
            </div>
            <Link
              to="/cases"
              className="text-xs font-semibold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1 group"
            >
              <span>View all</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>

          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-12 rounded-xl bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : cases.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <div className="w-11 h-11 rounded-2xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center mx-auto">
                <FolderKanban className="w-5 h-5" />
              </div>
              <div className="text-sm font-semibold text-slate-800">No investigation cases yet</div>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Create your first case to organize digital evidence, assign team members, and track custody logs.
              </p>
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 active:scale-[0.98] transition-all"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create First Case</span>
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {cases.slice(0, 6).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => openCase(item)}
                  className="w-full text-left px-6 py-4 hover:bg-slate-50/90 transition-colors flex flex-wrap items-center justify-between gap-3 group"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-100 group-hover:bg-blue-100 transition-colors">
                        {item.case_number}
                      </span>
                      <span className="text-sm font-semibold text-slate-900 group-hover:text-blue-700 truncate transition-colors">
                        {item.title}
                      </span>
                    </div>
                    {item.description && (
                      <p className="text-xs text-slate-500 truncate mt-1 max-w-xl">
                        {item.description}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge value={item.priority} />
                    <StatusBadge value={item.status} />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4 animate-fade-up stagger-3">
          <div className="rounded-2xl bg-white border border-slate-200/80 p-5 shadow-sm space-y-3 hover:shadow-md transition-shadow">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Server className="w-4 h-4 text-teal-600" />
              <span>Backend Service Status</span>
            </div>
            <div className="flex items-center justify-between text-xs bg-slate-50 border border-slate-200/80 rounded-xl px-3.5 py-2.5">
              <span className="text-slate-600 font-medium">FastAPI Health</span>
              <span className="inline-flex items-center gap-2 font-mono font-semibold text-slate-900">
                <span className="relative flex h-2 w-2">
                  {health?.status === "healthy" && (
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  )}
                  <span
                    className={`relative inline-flex rounded-full h-2 w-2 ${
                      health?.status === "healthy" ? "bg-emerald-500" : "bg-rose-500"
                    }`}
                  />
                </span>
                <span className={health?.status === "healthy" ? "text-emerald-700" : "text-rose-700"}>
                  {health?.status || "checking..."}
                </span>
              </span>
            </div>
            <div className="text-xs text-slate-500">
              Connected to PostgreSQL relational core with JWT &amp; Argon2 enforcement.
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200/80 p-5 shadow-sm space-y-3 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Shield className="w-4 h-4 text-blue-600" />
                <span>Access &amp; Role Scope</span>
              </div>
              <StatusBadge value={user?.role} />
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {isAdmin
                ? "Administrators have oversight access across all cases, with every access event recorded in audit_logs."
                : "Investigators can access cases they created or were explicitly assigned to via case_members."}
            </p>
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>Closed / Archived</span>
              <span className="font-semibold text-slate-800 tabular-nums">
                {loading ? "—" : stats.closedCount}
              </span>
            </div>
          </div>
        </div>
      </div>

      <CreateCaseModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onCreated={handleCreated}
      />
    </div>
  );
}

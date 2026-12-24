import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Clock,
  Database,
  FileSearch,
  FileText,
  FolderKanban,
  Network,
  Plus,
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

const WORKSPACE_TOOLS = [
  {
    key: "analyzer",
    label: "Analyzer",
    icon: FileSearch,
    pillClass: "bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-600 hover:text-white hover:border-blue-600",
    cardClass: "bg-white border-slate-200 text-slate-700 hover:bg-blue-600 hover:text-white hover:border-blue-600",
  },
  {
    key: "timeline",
    label: "Timeline",
    icon: Clock,
    pillClass: "bg-teal-50 text-teal-700 border-teal-200 hover:bg-teal-600 hover:text-white hover:border-teal-600",
    cardClass: "bg-white border-slate-200 text-slate-700 hover:bg-teal-600 hover:text-white hover:border-teal-600",
  },
  {
    key: "graph",
    label: "Graph",
    icon: Network,
    pillClass: "bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-600 hover:text-white hover:border-indigo-600",
    cardClass: "bg-white border-slate-200 text-slate-700 hover:bg-indigo-600 hover:text-white hover:border-indigo-600",
  },
];

function pct(part, total) {
  if (!total) {
    return 0;
  }
  return Math.round((part / total) * 100);
}

function PipelineSection({ title, summaryText, total, segments, divided = false }) {
  return (
    <div className={divided ? "pt-3.5 border-t border-slate-100 space-y-2" : "space-y-2"}>
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-slate-800">{title}</span>
        <span className="text-slate-500 tabular-nums">{summaryText}</span>
      </div>
      <div className="h-2 rounded-full bg-slate-100 overflow-hidden flex">
        {segments.map(
          (seg) =>
            seg.count > 0 && (
              <div
                key={seg.label}
                className={`${seg.color} transition-all duration-300`}
                style={{ width: `${pct(seg.count, total)}%` }}
              />
            )
        )}
      </div>
      <div className="grid grid-cols-3 gap-2 text-[11px]">
        {segments.map((seg) => (
          <div key={seg.label} className="rounded-lg bg-slate-50 border border-slate-100 px-2.5 py-1.5">
            <div className="flex items-center gap-1.5 text-slate-500">
              <span className={`w-1.5 h-1.5 rounded-full ${seg.color}`} />
              <span>{seg.label}</span>
            </div>
            <div className="font-bold text-slate-900 tabular-nums mt-0.5">{seg.count}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function QuickWorkspaceButtons({ item, onOpen, cardTone = false }) {
  return (
    <div
      className={`grid grid-cols-3 gap-1.5 ${cardTone ? "pt-1 border-t border-slate-200/70" : ""
        }`}
    >
      {WORKSPACE_TOOLS.map((tool) => {
        const Icon = tool.icon;
        return (
          <button
            key={tool.key}
            type="button"
            onClick={() => onOpen(item, tool.key)}
            className={`inline-flex items-center justify-center gap-1 text-[11px] border transition-colors ${cardTone
              ? `py-1 rounded-md font-medium ${tool.cardClass}`
              : `px-2 py-1.5 rounded-lg font-semibold ${tool.pillClass}`
              }`}
          >
            <Icon className="w-3 h-3" />
            <span>{tool.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { setActiveCase } = useCaseContext();
  const navigate = useNavigate();

  const [cases, setCases] = useState([]);
  const [summary, setSummary] = useState(null);
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [casesRes, summaryRes, healthRes] = await Promise.all([
        apiClient.get("/cases", { params: { limit: 50, offset: 0 } }),
        apiClient.get("/dashboard/summary"),
        apiClient.get("/health").catch(() => ({ data: { status: "unreachable" } })),
      ]);
      setCases(casesRes.data.items || []);
      setSummary(summaryRes.data);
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

  const handleCreated = (newCase) => {
    setActiveCase(newCase);
    loadDashboard();
  };

  const openCase = (item, subPath = "") => {
    setActiveCase(item);
    navigate(subPath ? `/cases/${item.id}/${subPath}` : `/cases/${item.id}`);
  };

  const totalCases = summary?.total_cases ?? 0;
  const openCases = summary?.open_cases ?? 0;
  const activeCases = summary?.in_progress_cases ?? 0;
  const closedCases = summary?.closed_cases ?? 0;

  const totalEvidence = summary?.total_evidence ?? 0;
  const completedEvidence = summary?.processing_counts?.Completed ?? 0;
  const queuedEvidence =
    (summary?.processing_counts?.Pending ?? 0) + (summary?.processing_counts?.Processing ?? 0);
  const failedEvidence = summary?.processing_counts?.Failed ?? 0;

  const priorityCases = cases
    .filter(
      (c) =>
        (c.priority === "critical" || c.priority === "high") &&
        c.status !== "closed" &&
        c.status !== "archived"
    )
    .sort((a, b) => (a.priority === "critical" ? -1 : 1) - (b.priority === "critical" ? -1 : 1))
    .slice(0, 3);

  const isHealthy = health?.status === "healthy";
  const initials = (user?.name || "U")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");

  const kpiCards = [
    {
      label: "Accessible Cases",
      value: summary?.total_cases ?? 0,
      hint: `${summary?.open_cases ?? 0} open • ${summary?.in_progress_cases ?? 0} active`,
      icon: FolderKanban,
      iconWrap: "bg-blue-50 text-blue-600 border-blue-200",
    },
    {
      label: "Evidence Files",
      value: summary?.total_evidence ?? 0,
      hint: `${summary?.processing_counts?.Completed ?? 0} parsed • ${summary?.processing_counts?.Failed ?? 0} failed`,
      icon: FileText,
      iconWrap: "bg-teal-50 text-teal-600 border-teal-200",
    },
    {
      label: "Parsed Events",
      value: summary?.total_events ?? 0,
      hint: "Normalized UTC records",
      icon: Database,
      iconWrap: "bg-indigo-50 text-indigo-600 border-indigo-200",
    },
    {
      label: "High / Critical",
      value: summary?.high_critical_cases ?? 0,
      hint: "Escalated incident priority",
      icon: Shield,
      iconWrap: "bg-rose-50 text-rose-600 border-rose-200",
    },
  ];

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Investigation Dashboard
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Welcome back, <span className="font-semibold text-slate-800">{user?.name}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/cases"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 hover:border-slate-300 active:scale-[0.98] shadow-sm transition-all"
          >
            <FolderKanban className="w-4 h-4 text-blue-600" />
            <span>Investigations</span>
          </Link>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 active:scale-[0.98] shadow-sm shadow-blue-600/20 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>New Investigation</span>
          </button>
          <Link
            to="/profile"
            aria-label="Open investigator profile"
            title="Investigator Profile"
            className="inline-flex items-center gap-2.5 pl-1.5 pr-3.5 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 hover:border-slate-300 active:scale-[0.98] shadow-sm transition-all"
          >
            <span className="w-7 h-7 rounded-full bg-blue-50 border border-blue-200 flex items-center justify-center text-xs font-bold text-blue-700 shrink-0">
              {initials}
            </span>
            <span className="text-sm font-semibold text-slate-800 max-w-[140px] truncate">
              {user?.name || "Profile"}
            </span>
          </Link>
        </div>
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
              <h2 className="text-lg font-semibold text-slate-900">Recent Investigations</h2>
            </div>
            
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
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 active:scale-[0.98] shadow-sm shadow-blue-600/20 transition-all"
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
                      <span className=" text-xs font-semibold px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 group-hover:bg-blue-100 transition-colors">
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

        <div className="space-y-5 animate-fade-up stagger-3">
          <div className="rounded-2xl bg-white border border-slate-200/80 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <span>Case &amp; Evidence Pipeline</span>
              </div>
              
            </div>

            {loading ? (
              <div className="space-y-3">
                <div className="h-14 rounded-xl bg-slate-100 animate-pulse" />
                <div className="h-14 rounded-xl bg-slate-100 animate-pulse" />
              </div>
            ) : (
              <div className="space-y-4">
                <PipelineSection
                  title="Case Lifecycle"
                  summaryText={`${totalCases} total`}
                  total={totalCases}
                  segments={[
                    { label: "Open", count: openCases, color: "bg-blue-600" },
                    { label: "Active", count: activeCases, color: "bg-amber-500" },
                    { label: "Closed", count: closedCases, color: "bg-emerald-500" },
                  ]}
                />
                <PipelineSection
                  title="Evidence Ingestion"
                  summaryText={`${pct(completedEvidence, totalEvidence)}% parsed`}
                  total={totalEvidence}
                  divided
                  segments={[
                    { label: "Parsed", count: completedEvidence, color: "bg-emerald-500" },
                    { label: "Queued", count: queuedEvidence, color: "bg-amber-500" },
                    { label: "Failed", count: failedEvidence, color: "bg-rose-500" },
                  ]}
                />
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-white border border-slate-200/80 p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <span>Priority Watchlist</span>
              </div>
             
            </div>

            {loading ? (
              <div className="space-y-2">
                {[1, 2].map((n) => (
                  <div key={n} className="h-16 rounded-xl bg-slate-100 animate-pulse" />
                ))}
              </div>
            ) : priorityCases.length === 0 ? (
              <div className="space-y-3">
                <div className="rounded-xl bg-slate-50 border border-slate-100 px-3.5 py-3 text-xs text-slate-500">
                  No active Critical or High priority escalations.
                </div>
                {cases.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Quick Jump • {cases[0].case_number}
                    </div>
                    <QuickWorkspaceButtons item={cases[0]} onOpen={openCase} />
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-2.5">
                {priorityCases.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl bg-slate-50/90 border border-slate-200/80 p-3 space-y-2 hover:bg-white hover:border-blue-300 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => openCase(item)}
                      className="w-full text-left space-y-1 group"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className=" text-[11px] font-semibold text-blue-700">
                          {item.case_number}
                        </span>
                        <StatusBadge value={item.priority} />
                      </div>
                      <div className="text-xs font-semibold text-slate-900 group-hover:text-blue-700 truncate transition-colors">
                        {item.title}
                      </div>
                    </button>

                    <QuickWorkspaceButtons item={item} onOpen={openCase} cardTone />
                  </div>
                ))}
              </div>
            )}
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

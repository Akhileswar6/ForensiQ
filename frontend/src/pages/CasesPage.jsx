import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FolderKanban, Plus, RefreshCw, Search } from "lucide-react";
import apiClient, { extractErrorMessage } from "../api/client";
import { useCaseContext } from "../context/CaseContext";
import CreateCaseModal from "../components/CreateCaseModal";
import StatusBadge from "../components/StatusBadge";

export default function CasesPage() {
  const { activeCase, setActiveCase } = useCaseContext();

  const [cases, setCases] = useState([]);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);

  const fetchCases = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = { limit: 50, offset: 0 };
      if (q.trim()) {
        params.q = q.trim();
      }
      if (statusFilter) {
        params.status = statusFilter;
      }
      if (priorityFilter) {
        params.priority = priorityFilter;
      }
      const res = await apiClient.get("/cases", { params });
      setCases(res.data.items || []);
      setTotal(res.data.total ?? 0);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load cases"));
    } finally {
      setLoading(false);
    }
  }, [q, statusFilter, priorityFilter]);

  useEffect(() => {
    fetchCases();
  }, [fetchCases]);

  const handleCreated = (newCase) => {
    setActiveCase(newCase);
    fetchCases();
  };

  return (
    <div className="space-y-5 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Investigations</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {total} authorized {total === 1 ? "case" : "cases"} — pin an active case or open its detail workspace
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 active:scale-[0.98] shadow-sm shadow-blue-600/20 transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>New Case</span>
        </button>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm p-4 flex flex-wrap items-center gap-3 animate-fade-up stagger-1">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by case number, title, or description..."
            className="w-full rounded-xl bg-slate-50 border border-slate-200 pl-10 pr-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 transition-all focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2 text-sm text-slate-800 transition-all focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
        >
          <option value="">All Statuses</option>
          <option value="open">Open</option>
          <option value="in_progress">In Progress</option>
          <option value="closed">Closed</option>
          <option value="archived">Archived</option>
        </select>

        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2 text-sm text-slate-800 transition-all focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
        >
          <option value="">All Priorities</option>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="critical">Critical</option>
        </select>

        <button
          type="button"
          onClick={fetchCases}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 active:scale-[0.98] transition-all"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-blue-600" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm font-medium text-rose-700 animate-fade-up">
          {error}
        </div>
      )}

      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm overflow-hidden animate-fade-up stagger-2">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3.5 font-semibold">Case #</th>
                <th className="px-5 py-3.5 font-semibold">Title</th>
                <th className="px-5 py-3.5 font-semibold">Status</th>
                <th className="px-5 py-3.5 font-semibold">Priority</th>
                <th className="px-5 py-3.5 font-semibold">Created</th>
                <th className="px-5 py-3.5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                [1, 2, 3, 4].map((row) => (
                  <tr key={row}>
                    <td colSpan={6} className="px-5 py-3.5">
                      <div className="h-8 rounded-lg bg-slate-100 animate-pulse" />
                    </td>
                  </tr>
                ))
              ) : cases.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center">
                    <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-2.5">
                      <FolderKanban className="w-5 h-5" />
                    </div>
                    <div className="text-sm font-semibold text-slate-800">No matching cases found</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Try clearing filters or create a new investigation case.
                    </div>
                  </td>
                </tr>
              ) : (
                cases.map((item) => {
                  const isActive = activeCase?.id === item.id;
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/90 transition-colors">
                      <td className="px-5 py-3.5 font-mono text-xs font-semibold text-blue-700 whitespace-nowrap">
                        {item.case_number}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-slate-900">{item.title}</div>
                        {item.description && (
                          <div className="text-xs text-slate-500 truncate max-w-md mt-0.5">
                            {item.description}
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <StatusBadge value={item.status} />
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <StatusBadge value={item.priority} />
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                        {new Date(item.created_at).toLocaleString()}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => setActiveCase(item)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border active:scale-[0.97] transition-all ${
                            isActive
                              ? "bg-teal-50 text-teal-700 border-teal-200"
                              : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                          }`}
                        >
                          {isActive ? "Active" : "Set Active"}
                        </button>
                        <Link
                          to={`/cases/${item.id}`}
                          onClick={() => setActiveCase(item)}
                          className="inline-block px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 active:scale-[0.97] text-white shadow-sm transition-all"
                        >
                          Open
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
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

const STATUS_STYLES = {
  open: {
    pill: "bg-blue-50 text-blue-700 border-blue-200",
    dot: "bg-blue-600",
  },
  in_progress: {
    pill: "bg-amber-50 text-amber-800 border-amber-200",
    dot: "bg-amber-500",
  },
  closed: {
    pill: "bg-emerald-50 text-emerald-700 border-emerald-200",
    dot: "bg-emerald-600",
  },
  archived: {
    pill: "bg-slate-100 text-slate-600 border-slate-200",
    dot: "bg-slate-400",
  },
  pending: {
    pill: "bg-slate-100 text-slate-700 border-slate-200",
    dot: "bg-slate-500",
  },
  processing: {
    pill: "bg-blue-50 text-blue-700 border-blue-200",
    dot: "bg-blue-600 animate-pulse",
  },
  completed: {
    pill: "bg-emerald-50 text-emerald-700 border-emerald-200",
    dot: "bg-emerald-600",
  },
  failed: {
    pill: "bg-rose-50 text-rose-700 border-rose-200",
    dot: "bg-rose-600",
  },
  low: {
    pill: "bg-slate-100 text-slate-700 border-slate-200",
    dot: "bg-slate-500",
  },
  medium: {
    pill: "bg-sky-50 text-sky-700 border-sky-200",
    dot: "bg-sky-500",
  },
  high: {
    pill: "bg-orange-50 text-orange-700 border-orange-200",
    dot: "bg-orange-500",
  },
  critical: {
    pill: "bg-rose-50 text-rose-700 border-rose-200",
    dot: "bg-rose-600",
  },
  owner: {
    pill: "bg-indigo-50 text-indigo-700 border-indigo-200",
    dot: "bg-indigo-600",
  },
  editor: {
    pill: "bg-teal-50 text-teal-700 border-teal-200",
    dot: "bg-teal-600",
  },
  viewer: {
    pill: "bg-slate-100 text-slate-600 border-slate-200",
    dot: "bg-slate-400",
  },
  admin: {
    pill: "bg-violet-50 text-violet-700 border-violet-200",
    dot: "bg-violet-600",
  },
  investigator: {
    pill: "bg-cyan-50 text-cyan-800 border-cyan-200",
    dot: "bg-cyan-600",
  },
};

export default function StatusBadge({ value }) {
  const key = String(value || "").toLowerCase();
  const style = STATUS_STYLES[key] || {
    pill: "bg-slate-100 text-slate-700 border-slate-200",
    dot: "bg-slate-400",
  };
  const label = key.replace(/_/g, " ");
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border capitalize ${style.pill}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
      <span>{label}</span>
    </span>
  );
}

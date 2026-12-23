import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Check, Copy, Save, UserPlus, Users } from "lucide-react";
import apiClient, { extractErrorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useCaseContext } from "../context/CaseContext";
import CaseEvidencePanel from "../components/CaseEvidencePanel";
import StatusBadge from "../components/StatusBadge";

const LIFECYCLE_STEPS = [
  { key: "open", label: "Open" },
  { key: "in_progress", label: "In Progress" },
  { key: "closed", label: "Closed" },
  { key: "archived", label: "Archived" },
];

export default function CaseDetailPage() {
  const { caseId } = useParams();
  const { user, isAdmin } = useAuth();
  const { setActiveCase } = useCaseContext();

  const [caseData, setCaseData] = useState(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState("open");
  const [priority, setPriority] = useState("medium");

  const [memberUserId, setMemberUserId] = useState("");
  const [memberPermission, setMemberPermission] = useState("editor");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const fetchCaseDetail = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiClient.get(`/cases/${caseId}`);
      const data = res.data;
      setCaseData(data);
      setTitle(data.title);
      setDescription(data.description || "");
      setStatus(data.status);
      setPriority(data.priority);
      setActiveCase(data);
    } catch (err) {
      setError(extractErrorMessage(err, "Unable to load case details"));
    } finally {
      setLoading(false);
    }
  }, [caseId, setActiveCase]);

  useEffect(() => {
    fetchCaseDetail();
  }, [fetchCaseDetail]);

  const myPermission = useMemo(() => {
    if (isAdmin) {
      return "admin";
    }
    const found = caseData?.members?.find((m) => m.user_id === user?.id);
    return found?.permission || null;
  }, [caseData, isAdmin, user]);

  const canEdit = isAdmin || myPermission === "owner" || myPermission === "editor";
  const canManageMembers = isAdmin || myPermission === "owner";

  const activeStageIndex = LIFECYCLE_STEPS.findIndex((s) => s.key === caseData?.status);

  const copyCaseId = async () => {
    if (!caseData?.id) {
      return;
    }
    try {
      await navigator.clipboard.writeText(caseData.id);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      setCopiedId(false);
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    setFeedback("");
    setError("");
    setSaving(true);
    try {
      const res = await apiClient.patch(`/cases/${caseId}`, {
        title: title.trim(),
        description: description.trim() || null,
        status,
        priority,
      });
      setCaseData((prev) => (prev ? { ...prev, ...res.data } : res.data));
      setActiveCase(res.data);
      setFeedback("Case updated and recorded in audit_logs.");
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to update case"));
    } finally {
      setSaving(false);
    }
  };

  const handleAddMember = async (e) => {
    e.preventDefault();
    setFeedback("");
    setError("");
    setAssigning(true);
    try {
      await apiClient.post(`/cases/${caseId}/members`, {
        user_id: memberUserId.trim(),
        permission: memberPermission,
      });
      setMemberUserId("");
      setFeedback("Case member permission updated.");
      await fetchCaseDetail();
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to assign member"));
    } finally {
      setAssigning(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="h-28 rounded-2xl bg-white border border-slate-200/80 animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 h-80 rounded-2xl bg-white border border-slate-200/80 animate-pulse" />
          <div className="h-80 rounded-2xl bg-white border border-slate-200/80 animate-pulse" />
        </div>
      </div>
    );
  }

  if (!caseData) {
    return (
      <div className="space-y-4 animate-fade-up">
        <Link to="/cases" className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:text-blue-700">
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Investigations</span>
        </Link>
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm font-medium text-rose-700">
          {error || "Case could not be loaded."}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm p-5 space-y-4">
        <Link to="/cases" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 transition-colors">
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Investigations</span>
        </Link>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono text-xs font-semibold px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-200">
              {caseData.case_number}
            </span>
            <h1 className="text-xl font-bold text-slate-900">{caseData.title}</h1>
            <StatusBadge value={caseData.status} />
            <StatusBadge value={caseData.priority} />
          </div>

          <button
            type="button"
            onClick={copyCaseId}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono text-slate-600 bg-slate-100 hover:bg-slate-200 active:scale-[0.98] border border-slate-200 transition-all"
          >
            {copiedId ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedId ? "Copied UUID" : caseData.id}</span>
          </button>
        </div>

        <div className="grid grid-cols-4 gap-2 pt-2">
          {LIFECYCLE_STEPS.map((step, index) => {
            const reached = index <= activeStageIndex;
            const current = index === activeStageIndex;
            return (
              <div key={step.key} className="space-y-1.5">
                <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      current ? "bg-blue-600 w-full" : reached ? "bg-teal-500 w-full" : "w-0"
                    }`}
                  />
                </div>
                <div
                  className={`text-[11px] font-medium transition-colors ${
                    current ? "text-blue-700 font-semibold" : reached ? "text-teal-700" : "text-slate-400"
                  }`}
                >
                  {step.label}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm font-medium text-rose-700 animate-fade-up">
          {error}
        </div>
      )}

      {feedback && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm font-medium text-emerald-700 animate-fade-up">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form
          onSubmit={handleUpdate}
          className="lg:col-span-2 rounded-2xl bg-white border border-slate-200/80 shadow-sm p-6 space-y-4 animate-fade-up stagger-1"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Case Metadata &amp; Status</h2>
              <p className="text-xs text-slate-500">Changes commit atomically with an audit trail entry</p>
            </div>
            {!canEdit && (
              <span className="text-xs px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 border border-slate-200 font-medium">
                Read-only ({myPermission || "viewer"})
              </span>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Case Title</label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={200}
              disabled={!canEdit}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl bg-white border border-slate-300 px-3.5 py-2 text-sm text-slate-900 disabled:bg-slate-50 disabled:text-slate-500 transition-shadow focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Status</label>
              <select
                disabled={!canEdit}
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full rounded-xl bg-white border border-slate-300 px-3.5 py-2 text-sm text-slate-900 disabled:bg-slate-50 disabled:text-slate-500 transition-shadow focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
              >
                <option value="open">Open</option>
                <option value="in_progress">In Progress</option>
                <option value="closed">Closed</option>
                <option value="archived">Archived</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Priority</label>
              <select
                disabled={!canEdit}
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full rounded-xl bg-white border border-slate-300 px-3.5 py-2 text-sm text-slate-900 disabled:bg-slate-50 disabled:text-slate-500 transition-shadow focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Description</label>
            <textarea
              rows={4}
              disabled={!canEdit}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl bg-white border border-slate-300 px-3.5 py-2 text-sm text-slate-900 disabled:bg-slate-50 disabled:text-slate-500 transition-shadow focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
            />
          </div>

          {canEdit && (
            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 active:scale-[0.98] shadow-sm disabled:opacity-50 transition-all"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? "Saving..." : "Save Changes"}</span>
              </button>
            </div>
          )}
        </form>

        <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm p-6 space-y-4 animate-fade-up stagger-2">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-600" />
              <h2 className="text-sm font-bold text-slate-900">
                Case Members ({caseData.members?.length || 0})
              </h2>
            </div>
          </div>

          <div className="space-y-2.5">
            {(caseData.members || []).map((member) => {
              const memberInitials = (member.name || "U")
                .split(" ")
                .filter(Boolean)
                .slice(0, 2)
                .map((p) => p[0].toUpperCase())
                .join("");
              return (
                <div
                  key={member.id}
                  className="rounded-xl bg-slate-50 border border-slate-200/70 px-3.5 py-2.5 flex items-center justify-between gap-2.5 hover:border-slate-300 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 font-bold text-xs flex items-center justify-center shrink-0">
                      {memberInitials}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 truncate">
                        {member.name || "User"}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">{member.email}</div>
                    </div>
                  </div>
                  <StatusBadge value={member.permission} />
                </div>
              );
            })}
          </div>

          {canManageMembers && (
            <form onSubmit={handleAddMember} className="pt-4 border-t border-slate-100 space-y-3">
              <div className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <UserPlus className="w-3.5 h-3.5 text-teal-600" />
                <span>Assign / Update Member</span>
              </div>
              <input
                type="text"
                required
                value={memberUserId}
                onChange={(e) => setMemberUserId(e.target.value)}
                placeholder="Target User UUID"
                className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-xs font-mono text-slate-900 placeholder-slate-400 transition-shadow focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
              />
              <select
                value={memberPermission}
                onChange={(e) => setMemberPermission(e.target.value)}
                className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-xs text-slate-900 transition-shadow focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
              >
                <option value="viewer">Viewer (Read-only)</option>
                <option value="editor">Editor (Edit case)</option>
                <option value="owner">Owner (Full control)</option>
              </select>
              <button
                type="submit"
                disabled={assigning}
                className="w-full py-2 rounded-xl text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 active:scale-[0.98] shadow-sm disabled:opacity-50 transition-all"
              >
                {assigning ? "Assigning..." : "Assign Member"}
              </button>
            </form>
          )}
        </div>
      </div>

      <CaseEvidencePanel caseId={caseId} canUpload={canEdit} />
    </div>
  );
}

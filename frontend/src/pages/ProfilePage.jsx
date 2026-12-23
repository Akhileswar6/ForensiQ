import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  Calendar,
  Check,
  Copy,
  Eye,
  EyeOff,
  FolderKanban,
  KeyRound,
  Mail,
  Save,
  Shield,
  User,
} from "lucide-react";
import apiClient, { extractErrorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";
import StatusBadge from "../components/StatusBadge";

function evaluatePasswordStrength(value) {
  const checks = [
    { key: "len", label: "8+ chars", met: value.length >= 8 },
    { key: "case", label: "A-z", met: /[a-z]/.test(value) && /[A-Z]/.test(value) },
    { key: "num", label: "0-9", met: /\d/.test(value) },
    { key: "sym", label: "!@#", met: /[^A-Za-z0-9]/.test(value) },
  ];
  const score = value.length === 0 ? 0 : checks.filter((c) => c.met).length;

  const meta = {
    0: { label: "Enter password", text: "text-slate-400", bar: "bg-slate-200" },
    1: { label: "Weak", text: "text-rose-600", bar: "bg-rose-500" },
    2: { label: "Fair", text: "text-amber-600", bar: "bg-amber-500" },
    3: { label: "Good", text: "text-blue-600", bar: "bg-blue-500" },
    4: { label: "Strong", text: "text-emerald-600", bar: "bg-emerald-500" },
  };

  return { checks, score, ...meta[score] };
}

export default function ProfilePage() {
  const { user, isAdmin, updateUser } = useAuth();

  const [name, setName] = useState(user?.name || "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);

  const [caseTotal, setCaseTotal] = useState(0);
  const [ownedTotal, setOwnedTotal] = useState(0);
  const [activityItems, setActivityItems] = useState([]);
  const [totalActions, setTotalActions] = useState(0);

  const [loadingStats, setLoadingStats] = useState(true);
  const [savingName, setSavingName] = useState(false);
  const [savingPw, setSavingPw] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  const [profileFeedback, setProfileFeedback] = useState("");
  const [profileError, setProfileError] = useState("");
  const [pwFeedback, setPwFeedback] = useState("");
  const [pwError, setPwError] = useState("");

  useEffect(() => {
    setName(user?.name || "");
  }, [user?.name]);

  const strength = useMemo(() => evaluatePasswordStrength(newPassword), [newPassword]);

  const initials = useMemo(() => {
    return (user?.name || "U")
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join("");
  }, [user?.name]);

  const loadProfileData = useCallback(async () => {
    setLoadingStats(true);
    try {
      const [casesRes, activityRes] = await Promise.all([
        apiClient.get("/cases", { params: { limit: 200, offset: 0 } }),
        apiClient.get("/auth/me/activity", { params: { limit: 10 } }),
      ]);
      const items = casesRes.data.items || [];
      setCaseTotal(casesRes.data.total ?? items.length);
      setOwnedTotal(items.filter((c) => c.created_by === user?.id).length);
      setActivityItems(activityRes.data.items || []);
      setTotalActions(activityRes.data.total_actions ?? 0);
    } catch {
      setActivityItems([]);
    } finally {
      setLoadingStats(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadProfileData();
  }, [loadProfileData]);

  const copyUserId = async () => {
    if (!user?.id) {
      return;
    }
    try {
      await navigator.clipboard.writeText(user.id);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      setCopiedId(false);
    }
  };

  const handleSaveName = async (e) => {
    e.preventDefault();
    setProfileFeedback("");
    setProfileError("");
    setSavingName(true);
    try {
      const res = await apiClient.patch("/auth/me", { name: name.trim() });
      updateUser(res.data);
      setProfileFeedback("Display name updated.");
      loadProfileData();
    } catch (err) {
      setProfileError(extractErrorMessage(err, "Unable to update profile"));
    } finally {
      setSavingName(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwFeedback("");
    setPwError("");
    setSavingPw(true);
    try {
      await apiClient.patch("/auth/me", {
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setPwFeedback("Password updated with Argon2 hash and logged to audit trail.");
      loadProfileData();
    } catch (err) {
      setPwError(extractErrorMessage(err, "Unable to update password"));
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="rounded-2xl bg-[#0B1221] bg-forensic-grid text-white border border-slate-800 shadow-lg p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500 to-teal-500 flex items-center justify-center text-lg font-bold text-white shadow-lg shadow-blue-950/50 shrink-0">
              {initials}
            </div>
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white truncate">
                  {user?.name}
                </h1>
                <StatusBadge value={user?.role} />
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  <span>{user?.is_active ? "Active" : "Inactive"}</span>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-slate-400" />
                  <span>{user?.email}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span>
                    Joined {user?.created_at ? new Date(user.created_at).toLocaleDateString() : "—"}
                  </span>
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={copyUserId}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-mono bg-[#131F38] hover:bg-slate-800 text-slate-200 border border-slate-700 active:scale-[0.98] transition-all"
            title="Copy your User UUID to share with case owners"
          >
            {copiedId ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-blue-400" />
            )}
            <span>{copiedId ? "Copied User UUID" : `ID: ${user?.id}`}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white border border-slate-200/80 p-5 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 animate-fade-up stagger-1">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Accessible Cases
            </span>
            <FolderKanban className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums">
            {loadingStats ? "—" : caseTotal}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            {isAdmin ? "Full system oversight" : "Assigned investigations"}
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/80 p-5 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 animate-fade-up stagger-2">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Cases Created
            </span>
            <User className="w-4 h-4 text-teal-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums">
            {loadingStats ? "—" : ownedTotal}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">Owned investigations</div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/80 p-5 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 animate-fade-up stagger-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Audit Events
            </span>
            <Activity className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums">
            {loadingStats ? "—" : totalActions}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">Recorded custody actions</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 space-y-6">
          <form
            onSubmit={handleSaveName}
            className="rounded-2xl bg-white border border-slate-200/80 shadow-sm p-6 space-y-4 animate-fade-up stagger-1"
          >
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <User className="w-4 h-4 text-blue-600" />
              <div>
                <h2 className="text-sm font-bold text-slate-900">Account Identity</h2>
                <p className="text-xs text-slate-500">Update how your name appears in cases and custody logs</p>
              </div>
            </div>

            {profileError && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2 text-xs font-medium text-rose-700">
                {profileError}
              </div>
            )}
            {profileFeedback && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-xs font-medium text-emerald-700">
                {profileFeedback}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Full Name</label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl bg-white border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email Address</label>
              <input
                type="email"
                disabled
                value={user?.email || ""}
                className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2 text-sm text-slate-500 cursor-not-allowed"
              />
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={savingName || name.trim() === (user?.name || "")}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 active:scale-[0.98] disabled:opacity-50 transition-all"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingName ? "Saving..." : "Save Profile"}</span>
              </button>
            </div>
          </form>

          <form
            onSubmit={handleChangePassword}
            className="rounded-2xl bg-white border border-slate-200/80 shadow-sm p-6 space-y-4 animate-fade-up stagger-2"
          >
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <KeyRound className="w-4 h-4 text-teal-600" />
              <div>
                <h2 className="text-sm font-bold text-slate-900">Security &amp; Password</h2>
                <p className="text-xs text-slate-500">Rotate credentials protected by Argon2 hashing</p>
              </div>
            </div>

            {pwError && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2 text-xs font-medium text-rose-700">
                {pwError}
              </div>
            )}
            {pwFeedback && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-xs font-medium text-emerald-700">
                {pwFeedback}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Current Password</label>
              <div className="relative">
                <input
                  type={showCurrentPw ? "text" : "password"}
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current password"
                  className="w-full rounded-xl bg-white border border-slate-300 pl-3.5 pr-10 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPw((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showCurrentPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">New Password</label>
              <div className="relative">
                <input
                  type={showNewPw ? "text" : "password"}
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="w-full rounded-xl bg-white border border-slate-300 pl-3.5 pr-10 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPw((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              <div className="mt-2 space-y-1.5">
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4].map((step) => (
                    <div key={step} className="h-1.5 flex-1 rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          strength.score >= step ? `${strength.bar} w-full` : "w-0"
                        }`}
                      />
                    </div>
                  ))}
                  <span className={`text-[11px] font-semibold ml-1.5 min-w-[72px] text-right ${strength.text}`}>
                    {strength.label}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {strength.checks.map((item) => (
                    <span
                      key={item.key}
                      className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                        item.met ? "text-emerald-700" : "text-slate-400"
                      }`}
                    >
                      <Check className={`w-3 h-3 ${item.met ? "opacity-100" : "opacity-35"}`} />
                      <span>{item.label}</span>
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={savingPw}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 active:scale-[0.98] disabled:opacity-50 transition-all"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>{savingPw ? "Updating..." : "Update Password"}</span>
              </button>
            </div>
          </form>
        </div>

        <div className="lg:col-span-6 space-y-6">
          <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm p-6 space-y-3 animate-fade-up stagger-2">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-blue-600" />
                <h2 className="text-sm font-bold text-slate-900">Role Clearance &amp; Permissions</h2>
              </div>
              <StatusBadge value={user?.role} />
            </div>

            <ul className="space-y-2 text-xs text-slate-600">
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>Create new investigation cases and receive automatic owner permissions.</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  {isAdmin
                    ? "Administrator oversight across all system cases with audit logging."
                    : "Collaborate on cases assigned via case_members (viewer, editor, or owner)."}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>Share your User UUID from the top-right badge so teammates can assign you to cases.</span>
              </li>
            </ul>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm overflow-hidden animate-fade-up stagger-3">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-indigo-600" />
                <h2 className="text-sm font-bold text-slate-900">Recent Account Activity</h2>
              </div>
              <span className="text-xs text-slate-500">Latest {activityItems.length} events</span>
            </div>

            {loadingStats ? (
              <div className="p-6 space-y-2.5">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-10 rounded-xl bg-slate-100 animate-pulse" />
                ))}
              </div>
            ) : activityItems.length === 0 ? (
              <div className="p-6 text-xs text-slate-500">No recorded audit events yet.</div>
            ) : (
              <div className="divide-y divide-slate-100">
                {activityItems.map((entry) => (
                  <div
                    key={entry.id}
                    className="px-6 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900">{entry.action}</div>
                      <div className="text-[11px] text-slate-500 font-mono truncate">
                        {entry.object_type}
                        {entry.case_id ? ` • case ${entry.case_id.slice(0, 8)}...` : ""}
                      </div>
                    </div>
                    <div className="text-[11px] text-slate-400 whitespace-nowrap tabular-nums">
                      {new Date(entry.timestamp).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

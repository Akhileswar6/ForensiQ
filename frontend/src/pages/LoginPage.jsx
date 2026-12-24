import { useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Check,
  Clock,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Sparkles,
  User,
} from "lucide-react";
import { extractErrorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";

const HIGHLIGHTS = [
  {
    icon: Lock,
    title: "Immutable Forensic Custody",
    desc: "SHA-256 verification on ingestion with read-only original preservation.",
    iconClass: "bg-blue-500/15 border-blue-400/25 text-blue-300 group-hover:bg-blue-500 group-hover:text-white",
  },
  {
    icon: Clock,
    title: "Unified UTC Reconstruction",
    desc: "Normalize heterogeneous logs into a single chronological incident timeline.",
    iconClass: "bg-teal-500/15 border-teal-400/25 text-teal-300 group-hover:bg-teal-500 group-hover:text-white",
  },
  {
    icon: Sparkles,
    title: "Grounded AI & Human Review",
    desc: "Case-scoped RAG citations and ML anomaly indicators built for review.",
    iconClass: "bg-indigo-500/15 border-indigo-400/25 text-indigo-300 group-hover:bg-indigo-500 group-hover:text-white",
  },
];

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

export default function LoginPage() {
  const { isAuthenticated, login, register } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const isRegister = mode === "register";
  const strength = useMemo(() => evaluatePasswordStrength(password), [password]);

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const switchMode = (nextMode) => {
    if (nextMode === mode) {
      return;
    }
    setMode(nextMode);
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      if (mode === "login") {
        await login(email, password);
      } else {
        await register(name, email, password);
      }
      navigate("/", { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err, "Authentication failed"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden grid grid-cols-1 lg:grid-cols-12 bg-[#F3F6FB]">
      <div className="hidden lg:flex lg:col-span-5 bg-[#0B1221] bg-forensic-grid text-white p-8 xl:p-10 flex-col justify-between relative overflow-hidden border-r border-slate-800/80">
        <div className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full bg-blue-600/20 blur-3xl animate-float-glow" />
        <div
          className="pointer-events-none absolute -bottom-24 -right-24 w-72 h-72 rounded-full bg-teal-500/15 blur-3xl animate-float-glow"
          style={{ animationDelay: "-5s" }}
        />

        <div className="relative animate-fade-up">
          <div className="font-brand text-2xl font-bold tracking-wider text-white leading-none">
            FORENS<span className="text-blue-400">IQ</span>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <span className="h-[2px] w-6 rounded-full bg-blue-500" />
            <span className="text-xs font-medium tracking-wide text-slate-400">
              Incident Reconstruction Platform
            </span>
          </div>
        </div>

        <div className="relative space-y-5 my-auto py-4">
          <div className="space-y-2 animate-fade-up stagger-1">
            <h2 className="text-xl xl:text-2xl font-bold leading-snug tracking-tight text-white">
              Reconstruct cyber incidents with verifiable evidence traceability.
            </h2>
          </div>

          <div className="space-y-3">
            {HIGHLIGHTS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className={`group flex items-start gap-3.5 rounded-xl bg-[#131F38]/90 backdrop-blur-sm border border-slate-800 p-3.5 transition-all duration-300 ease-out hover:border-blue-500/50 hover:bg-[#131F38] hover:translate-x-1 animate-fade-up stagger-${idx + 2}`}
                >
                  <div
                    className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 transition-all duration-300 group-hover:scale-105 ${item.iconClass}`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-white">{item.title}</div>
                    <div className="text-xs text-slate-400 mt-0.5 leading-relaxed">{item.desc}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="relative flex items-center justify-between text-xs text-slate-400 animate-fade-in">
          <span>Role-based access • Append-only custody logging</span>
        </div>
      </div>

      <div className="lg:col-span-7 flex items-center justify-center p-4 sm:p-6 lg:h-screen lg:overflow-hidden relative">
        <div className="w-full max-w-md space-y-3.5 animate-scale-in">
          <div className="lg:hidden text-center">
            <div className="font-brand text-xl font-bold tracking-[0.22em] text-slate-900 leading-none">
              FORENS<span className="text-blue-600">IQ</span>
            </div>
            <div className="text-xs font-medium text-slate-500 mt-1">
              Incident Reconstruction Platform
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200/90 shadow-xl shadow-slate-900/5 overflow-hidden transition-all duration-300">
            <div className="px-6 pt-5 pb-4 border-b border-slate-100 bg-slate-50/70">
              <div key={mode} className="animate-tab-panel">
                <h1 className="text-lg font-bold tracking-tight text-slate-900">
                  {isRegister ? "Create investigator account" : "Sign in to your workspace"}
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  {isRegister
                    ? "Register a new investigator account to begin managing cases."
                    : "Enter your ForensiQ credentials to access authorized cases."}
                </p>
              </div>
            </div>

            <div className="p-5 sm:px-6 sm:py-5 space-y-4">
              <div className="relative grid grid-cols-2 p-1 rounded-xl bg-slate-100 border border-slate-200/80">
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-0.25rem)] rounded-lg bg-white shadow-sm border border-slate-200/80 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isRegister ? "translate-x-full" : "translate-x-0"
                  }`}
                />
                <button
                  type="button"
                  onClick={() => switchMode("login")}
                  className={`relative z-10 py-1.5 rounded-lg text-xs font-semibold transition-colors duration-200 ${
                    !isRegister ? "text-blue-600" : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => switchMode("register")}
                  className={`relative z-10 py-1.5 rounded-lg text-xs font-semibold transition-colors duration-200 ${
                    isRegister ? "text-blue-600" : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  Register
                </button>
              </div>

              {error && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2 text-xs font-medium text-rose-700 animate-fade-up">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-3">
                <div
                  className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isRegister ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0 pointer-events-none"
                  }`}
                >
                  <div className="overflow-hidden">
                    <div className="pb-0.5">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Full Name
                      </label>
                      <div className="relative group">
                        <User className="w-4 h-4 text-slate-400 group-focus-within:text-slate-800 transition-colors absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          required={isRegister}
                          disabled={!isRegister}
                          tabIndex={isRegister ? 0 : -1}
                          minLength={2}
                          maxLength={120}
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="John"
                          className="w-full rounded-xl bg-white border border-slate-300 hover:border-slate-400 pl-10 pr-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 shadow-none focus:outline-none focus:ring-1 focus:ring-slate-800 focus:border-slate-800 transition-colors"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email Address
                  </label>
                  <div className="relative group">
                    <Mail className="w-4 h-4 text-slate-400 group-focus-within:text-slate-800 transition-colors absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="john@forensiq.com"
                      className="w-full rounded-xl bg-white border border-slate-300 hover:border-slate-400 pl-10 pr-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 shadow-none focus:outline-none focus:ring-1 focus:ring-slate-800 focus:border-slate-800 transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Password
                  </label>
                  <div className="relative group">
                    <Lock className="w-4 h-4 text-slate-400 group-focus-within:text-slate-800 transition-colors absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={isRegister ? 8 : 1}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={isRegister ? "Minimum 8 characters" : "Enter your password"}
                      className="w-full rounded-xl bg-white border border-slate-300 hover:border-slate-400 pl-10 pr-10 py-2 text-sm text-slate-900 placeholder-slate-400 shadow-none focus:outline-none focus:ring-1 focus:ring-slate-800 focus:border-slate-800 transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 transition-colors"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  <div
                    className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      isRegister ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0 pointer-events-none"
                    }`}
                  >
                    <div className="overflow-hidden">
                      <div className="pt-2 space-y-1.5">
                        <div className="flex items-center gap-1.5">
                          {[1, 2, 3, 4].map((step) => (
                            <div
                              key={step}
                              className="h-1.5 flex-1 rounded-full bg-slate-200 overflow-hidden"
                            >
                              <div
                                className={`h-full rounded-full transition-all duration-300 ease-out ${
                                  strength.score >= step ? `${strength.bar} w-full` : "w-0"
                                }`}
                              />
                            </div>
                          ))}
                          <span className={`text-[11px] font-semibold ml-1.5 min-w-[76px] text-right transition-colors ${strength.text}`}>
                            {strength.label}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {strength.checks.map((item) => (
                            <span
                              key={item.key}
                              className={`inline-flex items-center gap-1 text-[11px] font-medium transition-colors duration-200 ${
                                item.met ? "text-emerald-700 font-semibold" : "text-slate-400"
                              }`}
                            >
                              <Check className={`w-3 h-3 transition-opacity ${item.met ? "opacity-100" : "opacity-35"}`} />
                              <span>{item.label}</span>
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="pt-1">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="group w-full py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 active:scale-[0.98] shadow-md shadow-blue-600/20 disabled:opacity-50 transition-all inline-flex items-center justify-center gap-2"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>{isRegister ? "Creating account..." : "Signing in..."}</span>
                      </>
                    ) : (
                      <>
                        <span>{isRegister ? "Create Investigator Account" : "Sign In"}</span>
                        <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

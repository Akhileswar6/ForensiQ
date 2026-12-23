import { useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  Check,
  Clock,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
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
  },
  {
    icon: Clock,
    title: "Unified UTC Reconstruction",
    desc: "Normalize heterogeneous logs into a single chronological incident timeline.",
  },
  {
    icon: Sparkles,
    title: "Grounded AI & Human Review",
    desc: "Case-scoped RAG citations and ML anomaly indicators built for review.",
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

  const strength = useMemo(() => evaluatePasswordStrength(password), [password]);

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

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
      <div className="hidden lg:flex lg:col-span-5 bg-[#0B1221] bg-forensic-grid text-white p-8 xl:p-10 flex-col justify-between relative overflow-hidden">
        <div className="flex items-center gap-3 animate-fade-up">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 shadow-lg shadow-blue-900/40 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="text-base font-bold tracking-wider">FORENSIQ</div>
            <div className="text-xs text-slate-400">Incident Reconstruction Platform</div>
          </div>
        </div>

        <div className="space-y-5 my-auto py-4">
          <h2 className="text-xl xl:text-2xl font-bold leading-snug text-white animate-fade-up stagger-1">
            Trace digital evidence. Reconstruct incidents.
          </h2>

          <div className="space-y-3">
            {HIGHLIGHTS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className={`flex items-start gap-3 rounded-xl bg-[#131F38]/80 border border-slate-800 p-3.5 transition-all duration-200 hover:border-slate-700 hover:translate-x-1 animate-fade-up stagger-${idx + 2}`}
                >
                  <div className="w-8 h-8 rounded-lg bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400 shrink-0">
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

        <div className="text-xs text-slate-500 animate-fade-in">
          Role-based access • Append-only chain-of-custody logging
        </div>
      </div>

      <div className="lg:col-span-7 flex items-center justify-center p-4 sm:p-6 lg:h-screen lg:overflow-hidden">
        <div className="w-full max-w-md space-y-3.5 animate-fade-up">
          <div className="lg:hidden flex items-center gap-3 justify-center">
            <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="text-base font-bold tracking-wide text-slate-900">FORENSIQ</div>
              <div className="text-xs text-slate-500">Digital Forensics Platform</div>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 shadow-xl shadow-slate-200/60 overflow-hidden">
            <div className="px-6 pt-4 pb-3.5 border-b border-slate-100">
              <h1 className="text-lg font-bold text-slate-900">
                {mode === "login" ? "Sign in to your workspace" : "Create investigator account"}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {mode === "login"
                  ? "Enter your ForensiQ credentials to access authorized cases."
                  : "Register a new investigator account to begin managing cases."}
              </p>
            </div>

            <div className="p-5 sm:px-6 sm:py-5 space-y-3.5">
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200/80">
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setError("");
                  }}
                  className={`py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 ${
                    mode === "login"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("register");
                    setError("");
                  }}
                  className={`py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 ${
                    mode === "register"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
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
                {mode === "register" && (
                  <div className="animate-fade-up">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Full Name
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={120}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="John"                        className="w-full rounded-xl bg-white border border-slate-300 pl-10 pr-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 transition-shadow focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="John@forensiq.com"
                      className="w-full rounded-xl bg-white border border-slate-300 pl-10 pr-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 transition-shadow focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={mode === "register" ? 8 : 1}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === "register" ? "Minimum 8 characters" : "Enter your password"}
                      className="w-full rounded-xl bg-white border border-slate-300 pl-10 pr-10 py-2 text-sm text-slate-900 placeholder-slate-400 transition-shadow focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  {mode === "register" && (
                    <div className="mt-2 space-y-1.5 animate-fade-in">
                      <div className="flex items-center gap-1.5">
                        {[1, 2, 3, 4].map((step) => (
                          <div
                            key={step}
                            className="h-1.5 flex-1 rounded-full bg-slate-200 overflow-hidden"
                          >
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
                            className={`inline-flex items-center gap-1 text-[11px] font-medium transition-colors ${
                              item.met ? "text-emerald-700" : "text-slate-400"
                            }`}
                          >
                            <Check className={`w-3 h-3 ${item.met ? "opacity-100" : "opacity-35"}`} />
                            <span>{item.label}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 active:scale-[0.98] shadow-sm shadow-blue-600/20 disabled:opacity-50 transition-all"
                >
                  {submitting
                    ? mode === "login"
                      ? "Signing in..."
                      : "Creating account..."
                    : mode === "login"
                    ? "Sign In"
                    : "Create Investigator Account"}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

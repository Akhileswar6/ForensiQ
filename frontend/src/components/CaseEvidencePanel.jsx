import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  FileText,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Upload,
} from "lucide-react";
import apiClient, { extractErrorMessage } from "../api/client";
import StatusBadge from "./StatusBadge";

function formatBytes(bytes) {
  if (!bytes && bytes !== 0) {
    return "—";
  }
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function CaseEvidencePanel({ caseId, canUpload }) {
  const fileInputRef = useRef(null);

  const [evidenceList, setEvidenceList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [verifyingId, setVerifyingId] = useState(null);
  const [verifyResult, setVerifyResult] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const fetchEvidence = useCallback(
    async (silent = false) => {
      if (!caseId) {
        return;
      }
      if (!silent) {
        setLoading(true);
      }
      try {
        const res = await apiClient.get(`/cases/${caseId}/evidence`);
        setEvidenceList(res.data.items || []);
      } catch (err) {
        setError(extractErrorMessage(err, "Failed to load case evidence"));
      } finally {
        if (!silent) {
          setLoading(false);
        }
      }
    },
    [caseId]
  );

  useEffect(() => {
    setVerifyResult(null);
    setError("");
    setFeedback("");
    fetchEvidence(false);
  }, [fetchEvidence]);

  const hasInFlight = useMemo(
    () => evidenceList.some((item) => item.status === "Pending" || item.status === "Processing"),
    [evidenceList]
  );

  useEffect(() => {
    if (!hasInFlight || !caseId) {
      return;
    }
    const timer = setInterval(() => {
      fetchEvidence(true);
    }, 2500);
    return () => clearInterval(timer);
  }, [hasInFlight, caseId, fetchEvidence]);

  const handleUploadFile = async (file) => {
    if (!file || !caseId || !canUpload) {
      return;
    }
    setError("");
    setFeedback("");
    setVerifyResult(null);
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await apiClient.post(`/cases/${caseId}/evidence`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setFeedback(`Uploaded ${res.data.original_name} — SHA-256 recorded and parsing queued.`);
      await fetchEvidence(true);
    } catch (err) {
      setError(extractErrorMessage(err, "Evidence upload failed"));
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    if (!canUpload || uploading) {
      return;
    }
    const droppedFile = e.dataTransfer?.files?.[0];
    if (droppedFile) {
      handleUploadFile(droppedFile);
    }
  };

  const handleVerify = async (item) => {
    setError("");
    setVerifyingId(item.id);
    try {
      const res = await apiClient.post(`/evidence/${item.id}/verify`);
      setVerifyResult({ ...res.data, original_name: item.original_name });
    } catch (err) {
      setError(extractErrorMessage(err, "Integrity verification failed"));
    } finally {
      setVerifyingId(null);
    }
  };

  const copyHash = async (item) => {
    try {
      await navigator.clipboard.writeText(item.sha256);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      setCopiedId(null);
    }
  };

  return (
    <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm p-6 space-y-5 animate-fade-up stagger-3">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            Case Evidence &amp; Documents ({evidenceList.length})
          </h2>
          <p className="text-xs text-slate-500">
            Upload files directly into this case — originals are hashed with SHA-256 and kept read-only
          </p>
        </div>

        <div className="flex items-center gap-2">
          {hasInFlight && (
            <span className="text-xs font-medium text-blue-600 animate-pulse mr-1">
              Parsing in progress...
            </span>
          )}
          <button
            type="button"
            onClick={() => fetchEvidence(false)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-blue-600" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (canUpload) {
            setDragging(true);
          }
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`rounded-xl border-2 border-dashed p-5 transition-all text-center ${
          !canUpload
            ? "bg-slate-50 border-slate-200 opacity-75 cursor-not-allowed"
            : dragging
            ? "bg-blue-50 border-blue-500 scale-[1.005]"
            : "bg-slate-50/60 border-slate-300 hover:border-blue-400"
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.json,.ndjson,.txt,.log"
          disabled={!canUpload || uploading}
          onChange={(e) => handleUploadFile(e.target.files?.[0])}
          className="hidden"
        />
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shrink-0">
            <Upload className={`w-5 h-5 ${uploading ? "animate-bounce" : ""}`} />
          </div>
          <div className="text-center sm:text-left">
            <div className="text-xs font-semibold text-slate-900">
              {!canUpload
                ? "Read-only permission on this case — uploads disabled"
                : uploading
                ? "Streaming file & calculating SHA-256..."
                : "Drag and drop evidence files here, or choose a file for this case"}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              Supported: <span className="font-mono font-medium">CSV, JSON, NDJSON, TXT, LOG</span> (max 50 MB)
            </div>
          </div>
          {canUpload && (
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="sm:ml-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 active:scale-[0.98] disabled:opacity-50 shadow-sm transition-all shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{uploading ? "Uploading..." : "Upload File"}</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-medium text-rose-700 animate-fade-up">
          {error}
        </div>
      )}

      {feedback && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-medium text-emerald-700 animate-fade-up">
          {feedback}
        </div>
      )}

      {verifyResult && (
        <div
          className={`rounded-xl border p-4 space-y-2 animate-fade-up ${
            verifyResult.matched
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-rose-50 border-rose-300 text-rose-900"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold">
              {verifyResult.matched ? (
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
              ) : (
                <ShieldAlert className="w-4 h-4 text-rose-600" />
              )}
              <span>
                {verifyResult.matched
                  ? `Integrity Verified — ${verifyResult.original_name}`
                  : `TAMPER ALERT: Integrity Mismatch — ${verifyResult.original_name}`}
              </span>
            </div>
            <span className="text-[11px] font-mono opacity-80">
              {new Date(verifyResult.verified_at).toLocaleString()}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] font-mono">
            <div className="rounded-lg bg-white/75 border border-black/10 px-3 py-1.5 truncate">
              Stored: {verifyResult.stored_sha256}
            </div>
            <div className="rounded-lg bg-white/75 border border-black/10 px-3 py-1.5 truncate">
              Current: {verifyResult.current_sha256}
            </div>
          </div>
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-slate-200/80">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] uppercase tracking-wider text-slate-500">
              <th className="px-4 py-3 font-semibold">File</th>
              <th className="px-4 py-3 font-semibold">Size</th>
              <th className="px-4 py-3 font-semibold">SHA-256 Digest</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold">Events</th>
              <th className="px-4 py-3 font-semibold text-right">Integrity</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {loading ? (
              [1, 2].map((r) => (
                <tr key={r}>
                  <td colSpan={6} className="px-4 py-3">
                    <div className="h-8 rounded-lg bg-slate-100 animate-pulse" />
                  </td>
                </tr>
              ))
            ) : evidenceList.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500 text-xs">
                  No evidence files uploaded to this case yet.
                </td>
              </tr>
            ) : (
              evidenceList.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/90 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                      <div>
                        <div className="text-xs font-semibold text-slate-900">{item.original_name}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {item.mime_type}
                          {item.parser_version ? ` • ${item.parser_version}` : ""}
                        </div>
                        {item.error_message && (
                          <div className="text-[11px] text-rose-600 mt-0.5">{item.error_message}</div>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap tabular-nums">
                    {formatBytes(item.size_bytes)}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => copyHash(item)}
                      className="inline-flex items-center gap-1.5 font-mono text-[11px] px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition-colors"
                      title={item.sha256}
                    >
                      {copiedId === item.id ? (
                        <Check className="w-3 h-3 text-emerald-600" />
                      ) : (
                        <Copy className="w-3 h-3 text-slate-400" />
                      )}
                      <span>
                        {copiedId === item.id
                          ? "Copied"
                          : `${item.sha256.slice(0, 10)}...${item.sha256.slice(-6)}`}
                      </span>
                    </button>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <StatusBadge value={item.status} />
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-semibold text-slate-900 tabular-nums">
                        {item.event_count}
                      </span>
                      {item.warning_count > 0 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[11px] font-medium">
                          <AlertTriangle className="w-3 h-3" />
                          <span>{item.warning_count} warn</span>
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      disabled={verifyingId === item.id}
                      onClick={() => handleVerify(item)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 active:scale-[0.97] disabled:opacity-50 transition-all"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>{verifyingId === item.id ? "Checking..." : "Verify Hash"}</span>
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

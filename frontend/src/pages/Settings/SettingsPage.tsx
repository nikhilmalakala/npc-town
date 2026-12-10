import React, { useEffect, useState } from "react";
import { CheckCircle2, Cpu, RefreshCw, RotateCcw, Server, XCircle } from "lucide-react";
import { ConnectionState } from "../../hooks/useBackendHealth";
import { useToast } from "../../hooks/useToast";
import { getConfiguredApiBaseUrl, setConfiguredApiBaseUrl } from "../../services/api";
import { chatService } from "../../services/chatService";
import { HealthResponse, LLMStatusResponse } from "../../types/npc";

interface SettingsPageProps {
  connectionStatus: ConnectionState;
  health: HealthResponse | null;
  healthError: string | null;
  lastChecked: Date | null;
  onRefreshHealth: () => Promise<boolean>;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  connectionStatus,
  health,
  healthError,
  lastChecked,
  onRefreshHealth,
}) => {
  const [apiUrl, setApiUrl] = useState(() => getConfiguredApiBaseUrl());
  const [testing, setTesting] = useState(false);
  const [llmStatus, setLlmStatus] = useState<LLMStatusResponse | null>(null);
  const toast = useToast();

  useEffect(() => {
    chatService
      .getStatus()
      .then(setLlmStatus)
      .catch(() => setLlmStatus(null));
  }, [connectionStatus]);

  const defaultEnvUrl = (
    (import.meta.env.VITE_API_BASE_URL as string | undefined) || "http://localhost:8000"
  ).replace(/\/+$/, "");

  const handleSaveAndTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiUrl.trim()) {
      toast.error("Invalid URL", "Backend base URL cannot be empty.");
      return;
    }
    setConfiguredApiBaseUrl(apiUrl);
    setTesting(true);
    const ok = await onRefreshHealth();
    setTesting(false);
    if (ok) {
      toast.success("Backend connection verified", `Connected to ${getConfiguredApiBaseUrl()}`);
    } else {
      toast.error("Connection failed", "Could not reach /health on the configured URL.");
    }
  };

  const handleResetDefault = async () => {
    setConfiguredApiBaseUrl("");
    const fallback = getConfiguredApiBaseUrl();
    setApiUrl(fallback);
    setTesting(true);
    await onRefreshHealth();
    setTesting(false);
    toast.info("Restored default URL", fallback);
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div className="rounded-xl border border-slate-800/90 bg-[#101520] p-5">
        <div className="flex items-center gap-2.5 border-b border-slate-800/80 pb-3">
          <Server className="h-4 w-4 text-indigo-400" />
          <h2 className="text-sm font-semibold text-slate-100">Backend Connection Settings</h2>
        </div>

        <form onSubmit={(e) => void handleSaveAndTest(e)} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300">
              FastAPI Base URL
            </label>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Default comes from <code className="font-mono text-slate-300">VITE_API_BASE_URL</code>{" "}
              (<span className="font-mono">{defaultEnvUrl}</span>). Overrides are persisted in
              browser local storage.
            </p>
            <input
              type="url"
              value={apiUrl}
              onChange={(e) => setApiUrl(e.target.value)}
              placeholder="http://localhost:8000"
              className="mt-2 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-2 font-mono text-xs text-slate-100 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="submit"
              disabled={testing}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${testing ? "animate-spin" : ""}`} />
              Save &amp; Test Connection
            </button>
            <button
              type="button"
              onClick={() => void handleResetDefault()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0b0e14] px-3.5 py-2 text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:text-slate-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset to Env Default
            </button>
          </div>
        </form>
      </div>

      {/* Live Diagnostics */}
      <div className="rounded-xl border border-slate-800/90 bg-[#101520] p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-100">Live Health Diagnostics</h3>
          <span className="font-mono text-[11px] text-slate-500">
            GET /health
          </span>
        </div>

        <div className="rounded-lg border border-slate-800 bg-[#0b0e14] p-4 text-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Status</span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              {connectionStatus === "connected" ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  <span className="text-emerald-300">Connected</span>
                </>
              ) : (
                <>
                  <XCircle className="h-4 w-4 text-rose-400" />
                  <span className="text-rose-300">
                    {connectionStatus === "checking" ? "Checking..." : "Disconnected"}
                  </span>
                </>
              )}
            </span>
          </div>

          {health && (
            <>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Service</span>
                <span className="text-slate-200">{health.service}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Version</span>
                <span className="font-mono text-indigo-300">{health.version}</span>
              </div>
            </>
          )}

          {healthError && (
            <div className="pt-2 border-t border-slate-800 text-rose-300 break-words">
              Error: {healthError}
            </div>
          )}

          {lastChecked && (
            <div className="flex items-center justify-between pt-2 border-t border-slate-800 text-slate-500">
              <span>Last Checked</span>
              <span className="font-mono">{lastChecked.toLocaleTimeString()}</span>
            </div>
          )}
        </div>
      </div>

      {/* Backend LLM Provider Status (Credentials remain strictly backend-only) */}
      <div className="rounded-xl border border-slate-800/90 bg-[#101520] p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Cpu className="h-4 w-4 text-indigo-400" />
            LLM Intelligence Provider Status
          </h3>
          <span className="font-mono text-[11px] text-slate-500">GET /chat/status</span>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#0b0e14] p-4 text-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Configured</span>
            <span
              className={
                llmStatus?.configured ? "font-medium text-emerald-300" : "font-medium text-amber-300"
              }
            >
              {llmStatus ? (llmStatus.configured ? "Yes" : "Not Configured") : "Unavailable"}
            </span>
          </div>
          {llmStatus && (
            <>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Provider / Model</span>
                <span className="font-mono text-slate-200">
                  {llmStatus.provider ?? "—"} / {llmStatus.model ?? "—"}
                </span>
              </div>
              <p className="pt-2 border-t border-slate-800 text-[11px] text-slate-400">
                {llmStatus.detail}
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
};


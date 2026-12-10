import React from "react";
import { AlertCircle, Loader2, RefreshCw } from "lucide-react";

export const LoadingState: React.FC<{ message?: string }> = ({
  message = "Loading data from NPC Engine backend...",
}) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-slate-800/80 bg-[#101520] py-14 text-center">
    <Loader2 className="h-6 w-6 animate-spin text-indigo-400" />
    <p className="mt-3 text-sm text-slate-400">{message}</p>
  </div>
);

export const ErrorBanner: React.FC<{
  title?: string;
  message: string;
  onRetry?: () => void;
}> = ({ title = "Backend request failed", message, onRetry }) => (
  <div className="flex flex-col gap-3 rounded-xl border border-rose-500/30 bg-rose-950/20 p-4 sm:flex-row sm:items-center sm:justify-between">
    <div className="flex items-start gap-3">
      <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
      <div>
        <h3 className="text-sm font-medium text-rose-200">{title}</h3>
        <p className="mt-0.5 text-xs text-rose-300/80 break-words">{message}</p>
      </div>
    </div>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-200 transition hover:bg-rose-500/20"
      >
        <RefreshCw className="h-3.5 w-3.5" />
        Retry
      </button>
    )}
  </div>
);

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 bg-[#101520]/70 px-6 py-12 text-center">
    <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-800 bg-[#141b29] text-slate-400">
      {icon}
    </div>
    <h3 className="mt-4 text-sm font-semibold text-slate-200">{title}</h3>
    <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-400">{description}</p>
    {action && <div className="mt-5">{action}</div>}
  </div>
);


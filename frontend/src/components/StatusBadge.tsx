import React from "react";

export const ActiveStatusBadge: React.FC<{ isActive: boolean }> = ({ isActive }) => (
  <span
    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
      isActive
        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
        : "border-slate-700 bg-slate-800/70 text-slate-400"
    }`}
  >
    <span
      className={`h-1.5 w-1.5 rounded-full ${isActive ? "bg-emerald-400" : "bg-slate-500"}`}
    />
    {isActive ? "Active" : "Inactive"}
  </span>
);

export const EmotionBadge: React.FC<{ emotion: string; intensity?: number }> = ({
  emotion,
  intensity,
}) => {
  const label = emotion?.trim() || "neutral";
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-700/80 bg-[#141b29] px-2 py-0.5 text-xs text-slate-300">
      <span className="capitalize">{label}</span>
      {typeof intensity === "number" && (
        <span className="font-mono text-[11px] text-indigo-300">{Math.round(intensity)}</span>
      )}
    </span>
  );
};


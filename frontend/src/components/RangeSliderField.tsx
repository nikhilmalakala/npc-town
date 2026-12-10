import React from "react";

interface RangeSliderFieldProps {
  label: string;
  description?: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (value: number) => void;
  onReset?: () => void;
}

export const RangeSliderField: React.FC<RangeSliderFieldProps> = ({
  label,
  description,
  value,
  min = 0,
  max = 100,
  step = 1,
  onChange,
  onReset,
}) => {
  const safeValue = Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : min;

  return (
    <div className="rounded-lg border border-slate-800/80 bg-[#101520] p-3.5 transition hover:border-slate-700/80">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-200">{label}</span>
            <span className="font-mono text-[10px] text-slate-500">
              [{min}..{max}]
            </span>
          </div>
          {description && (
            <p className="mt-0.5 text-[11px] leading-snug text-slate-400">{description}</p>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <input
            type="number"
            value={safeValue}
            min={min}
            max={max}
            step={step}
            onChange={(e) => {
              const parsed = Number(e.target.value);
              if (!Number.isNaN(parsed)) {
                onChange(Math.min(max, Math.max(min, parsed)));
              }
            }}
            className="w-16 rounded-md border border-slate-800 bg-[#0b0e14] px-2 py-1 text-right font-mono text-xs text-indigo-300 focus:border-indigo-500 focus:outline-none"
          />
          {onReset && (
            <button
              type="button"
              onClick={onReset}
              className="rounded px-1.5 py-1 text-[10px] text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              title="Reset to default"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={safeValue}
        onChange={(e) => onChange(Number(e.target.value))}
        className="studio-slider mt-3 w-full"
      />
    </div>
  );
};


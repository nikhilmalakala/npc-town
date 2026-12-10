import React, { useState } from "react";
import { Plus, X } from "lucide-react";

interface TagListInputProps {
  label: string;
  description?: string;
  items: string[];
  placeholder?: string;
  onChange: (items: string[]) => void;
}

export const TagListInput: React.FC<TagListInputProps> = ({
  label,
  description,
  items,
  placeholder = "Type an item and press Enter or Add",
  onChange,
}) => {
  const [draft, setDraft] = useState("");

  const addItem = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    if (!items.includes(trimmed)) {
      onChange([...items, trimmed]);
    }
    setDraft("");
  };

  const updateItem = (idx: number, nextValue: string) => {
    const next = [...items];
    next[idx] = nextValue;
    onChange(next);
  };

  const removeItem = (idx: number) => {
    onChange(items.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-2">
      <div>
        <label className="block text-xs font-medium text-slate-200">{label}</label>
        {description && <p className="mt-0.5 text-[11px] text-slate-400">{description}</p>}
      </div>

      <div className="flex gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addItem();
            }
          }}
          placeholder={placeholder}
          className="w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-1.5 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
        />
        <button
          type="button"
          onClick={addItem}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-[#141b29] px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:bg-[#1a2334]"
        >
          <Plus className="h-3.5 w-3.5" />
          Add
        </button>
      </div>

      {items.length > 0 && (
        <div className="space-y-1.5 pt-1">
          {items.map((item, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="text"
                value={item}
                onChange={(e) => updateItem(idx, e.target.value)}
                onBlur={() => {
                  if (!item.trim()) removeItem(idx);
                }}
                className="w-full rounded-md border border-slate-800/90 bg-[#141b29]/70 px-2.5 py-1 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => removeItem(idx)}
                className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-rose-400"
                aria-label={`Remove ${item}`}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};


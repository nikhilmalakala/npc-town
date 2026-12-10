import React, { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Plus, RotateCcw, Sparkles, Trash2 } from "lucide-react";
import {
  STARTER_ATTRIBUTE_CATALOG,
  STARTER_ATTRIBUTE_CATEGORIES,
  StarterAttributeTemplate,
  instantiateStarterAttribute,
} from "../data/attributeCatalog";
import { CustomAttribute, CustomAttributeType } from "../types/npc";

interface CustomAttributeBuilderProps {
  attributes: CustomAttribute[];
  onChange: (attributes: CustomAttribute[]) => void;
}

export const CustomAttributeBuilder: React.FC<CustomAttributeBuilderProps> = ({
  attributes,
  onChange,
}) => {
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({
    personality: true,
    emotional: true,
    social: false,
    physical: false,
    fortune: false,
  });

  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState("personality");
  const [newDescription, setNewDescription] = useState("");
  const [newType, setNewType] = useState<CustomAttributeType>("numeric");
  const [newMin, setNewMin] = useState<number>(0);
  const [newMax, setNewMax] = useState<number>(100);
  const [newOptionsText, setNewOptionsText] = useState("Low, Medium, High");
  const [newValueText, setNewValueText] = useState<string>("50");
  const [newBoolValue, setNewBoolValue] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);

  const existingKeys = useMemo(() => {
    return new Set(attributes.map((a) => `${a.category.toLowerCase()}::${a.name.toLowerCase()}`));
  }, [attributes]);

  const toggleCategory = (cat: string) => {
    setExpandedCategories((prev) => ({ ...prev, [cat]: !prev[cat] }));
  };

  const addStarterAttribute = (template: StarterAttributeTemplate) => {
    const key = `${template.category.toLowerCase()}::${template.name.toLowerCase()}`;
    if (existingKeys.has(key)) return;
    onChange([...attributes, instantiateStarterAttribute(template)]);
  };

  const addCustomAttribute = () => {
    setFormError(null);
    const trimmedName = newName.trim();
    const trimmedCategory = newCategory.trim();
    if (!trimmedName) {
      setFormError("Attribute name is required.");
      return;
    }
    if (!trimmedCategory) {
      setFormError("Attribute category is required.");
      return;
    }
    const key = `${trimmedCategory.toLowerCase()}::${trimmedName.toLowerCase()}`;
    if (existingKeys.has(key)) {
      setFormError(`Attribute '${trimmedName}' already exists in category '${trimmedCategory}'.`);
      return;
    }

    let finalValue: number | boolean | string = 0;
    let minVal: number | null = null;
    let maxVal: number | null = null;
    let options: string[] = [];

    if (newType === "numeric") {
      if (newMin > newMax) {
        setFormError("Minimum value cannot exceed maximum value.");
        return;
      }
      const parsed = Number(newValueText);
      if (Number.isNaN(parsed)) {
        setFormError("Numeric initial value must be a valid number.");
        return;
      }
      if (parsed < newMin || parsed > newMax) {
        setFormError(`Initial value must be between ${newMin} and ${newMax}.`);
        return;
      }
      finalValue = parsed;
      minVal = newMin;
      maxVal = newMax;
    } else if (newType === "boolean") {
      finalValue = newBoolValue;
    } else if (newType === "categorical") {
      options = newOptionsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const trimmedVal = newValueText.trim();
      finalValue = trimmedVal || options[0] || "default";
      if (options.length > 0 && !options.includes(finalValue)) {
        options = [finalValue, ...options];
      }
    } else {
      finalValue = newValueText;
    }

    const attr: CustomAttribute = {
      id: crypto.randomUUID(),
      name: trimmedName,
      category: trimmedCategory,
      description: newDescription.trim(),
      attribute_type: newType,
      value: finalValue,
      min_value: minVal,
      max_value: maxVal,
      options,
    };

    onChange([...attributes, attr]);
    setNewName("");
    setNewDescription("");
  };

  const updateAttribute = (id: string, patch: Partial<CustomAttribute>) => {
    onChange(
      attributes.map((attr) => {
        if (attr.id !== id) return attr;
        const next: CustomAttribute = { ...attr, ...patch };
        if (patch.attribute_type && patch.attribute_type !== attr.attribute_type) {
          if (patch.attribute_type === "numeric") {
            next.min_value = next.min_value ?? 0;
            next.max_value = next.max_value ?? 100;
            next.value = Math.min(next.max_value, Math.max(next.min_value, 50));
            next.options = [];
          } else if (patch.attribute_type === "boolean") {
            next.min_value = null;
            next.max_value = null;
            next.value = false;
            next.options = [];
          } else if (patch.attribute_type === "categorical") {
            next.min_value = null;
            next.max_value = null;
            next.options = next.options.length > 0 ? next.options : ["Low", "Medium", "High"];
            next.value = next.options[0];
          } else {
            next.min_value = null;
            next.max_value = null;
            next.value = typeof attr.value === "string" ? attr.value : "";
            next.options = [];
          }
        }
        if (next.attribute_type === "numeric" && typeof next.value === "number") {
          const min = next.min_value ?? -1000000;
          const max = next.max_value ?? 1000000;
          if (min <= max) {
            next.value = Math.min(max, Math.max(min, next.value));
          }
        }
        return next;
      })
    );
  };

  const resetAttribute = (attr: CustomAttribute) => {
    const starter = STARTER_ATTRIBUTE_CATALOG.find(
      (s) =>
        s.name.toLowerCase() === attr.name.toLowerCase() &&
        s.category.toLowerCase() === attr.category.toLowerCase()
    );
    if (starter) {
      updateAttribute(attr.id, {
        value: starter.default_value,
        min_value: starter.min_value,
        max_value: starter.max_value,
        description: starter.description,
      });
      return;
    }
    if (attr.attribute_type === "numeric") {
      const min = attr.min_value ?? 0;
      const max = attr.max_value ?? 100;
      updateAttribute(attr.id, { value: Math.round((min + max) / 2) });
    } else if (attr.attribute_type === "boolean") {
      updateAttribute(attr.id, { value: false });
    } else if (attr.attribute_type === "categorical") {
      updateAttribute(attr.id, { value: attr.options[0] ?? "" });
    } else {
      updateAttribute(attr.id, { value: "" });
    }
  };

  const removeAttribute = (id: string) => {
    onChange(attributes.filter((a) => a.id !== id));
  };

  return (
    <div className="space-y-6">
      {/* Starter Attribute Catalog (optional expandable categories) */}
      <div className="rounded-xl border border-slate-800 bg-[#101520] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <Sparkles className="h-4 w-4 text-indigo-400" />
              Starter Attribute Catalog (Optional)
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Add categorized starter attributes with built-in interpretations. None are mandatory,
              and every attribute stays fully editable.
            </p>
          </div>
        </div>

        <div className="mt-3 space-y-2">
          {STARTER_ATTRIBUTE_CATEGORIES.map((category) => {
            const templates = STARTER_ATTRIBUTE_CATALOG.filter((t) => t.category === category);
            const isOpen = Boolean(expandedCategories[category]);

            return (
              <div
                key={category}
                className="rounded-lg border border-slate-800/80 bg-[#0b0e14]/70"
              >
                <button
                  type="button"
                  onClick={() => toggleCategory(category)}
                  className="flex w-full items-center justify-between px-3.5 py-2.5 text-left"
                >
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                    {category}
                  </span>
                  <span className="flex items-center gap-2 text-xs text-slate-400">
                    <span>{templates.length} starter attributes</span>
                    {isOpen ? (
                      <ChevronDown className="h-4 w-4" />
                    ) : (
                      <ChevronRight className="h-4 w-4" />
                    )}
                  </span>
                </button>

                {isOpen && (
                  <div className="grid gap-2 border-t border-slate-800/70 p-3 sm:grid-cols-2 lg:grid-cols-3">
                    {templates.map((tpl) => {
                      const alreadyAdded = existingKeys.has(
                        `${tpl.category.toLowerCase()}::${tpl.name.toLowerCase()}`
                      );
                      return (
                        <button
                          key={tpl.name}
                          type="button"
                          disabled={alreadyAdded}
                          onClick={() => addStarterAttribute(tpl)}
                          className={`flex flex-col items-start rounded-lg border p-2.5 text-left transition ${
                            alreadyAdded
                              ? "border-emerald-500/30 bg-emerald-500/5 opacity-70 cursor-default"
                              : "border-slate-800 bg-[#101520] hover:border-indigo-500/50 hover:bg-[#141b29]"
                          }`}
                        >
                          <div className="flex w-full items-center justify-between gap-2">
                            <span className="text-xs font-medium text-slate-100">{tpl.name}</span>
                            <span className="font-mono text-[10px] text-indigo-300">
                              {alreadyAdded ? "Added" : "+ Add"}
                            </span>
                          </div>
                          <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-slate-400">
                            {tpl.description}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Create Unlimited Custom Attribute Form */}
      <div className="rounded-xl border border-slate-800 bg-[#101520] p-4">
        <h3 className="text-sm font-semibold text-slate-100">Create Custom Attribute</h3>
        <p className="mt-0.5 text-xs text-slate-400">
          Define unlimited numeric, boolean, categorical, or text attributes with custom categories,
          ranges, and semantic descriptions.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="block text-xs font-medium text-slate-300">Attribute Name *</label>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g., Arcane Affinity, Luck, Stupidity"
              className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-1.5 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">Category *</label>
            <input
              type="text"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              placeholder="personality, emotional, physical, fortune, custom..."
              className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-1.5 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">Attribute Type</label>
            <select
              value={newType}
              onChange={(e) => {
                const nextType = e.target.value as CustomAttributeType;
                setNewType(nextType);
                if (nextType === "numeric") setNewValueText("50");
                if (nextType === "categorical") setNewValueText("Medium");
                if (nextType === "text") setNewValueText("");
              }}
              className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-1.5 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
            >
              <option value="numeric">Numeric (Slider + Bounds)</option>
              <option value="boolean">Boolean (True / False)</option>
              <option value="categorical">Categorical (Options)</option>
              <option value="text">Text</option>
            </select>
          </div>

          {newType === "numeric" && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-300">Minimum Value</label>
                <input
                  type="number"
                  value={newMin}
                  onChange={(e) => setNewMin(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-1.5 font-mono text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300">Maximum Value</label>
                <input
                  type="number"
                  value={newMax}
                  onChange={(e) => setNewMax(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-1.5 font-mono text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300">Initial Value</label>
                <input
                  type="number"
                  value={newValueText}
                  onChange={(e) => setNewValueText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-1.5 font-mono text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </>
          )}

          {newType === "boolean" && (
            <div className="flex items-end pb-1.5">
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-200">
                <input
                  type="checkbox"
                  checked={newBoolValue}
                  onChange={(e) => setNewBoolValue(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-700 bg-[#0b0e14] text-indigo-500"
                />
                Initial Value: {newBoolValue ? "True" : "False"}
              </label>
            </div>
          )}

          {newType === "categorical" && (
            <>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-300">
                  Options (comma-separated)
                </label>
                <input
                  type="text"
                  value={newOptionsText}
                  onChange={(e) => setNewOptionsText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-1.5 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300">Initial Value</label>
                <input
                  type="text"
                  value={newValueText}
                  onChange={(e) => setNewValueText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-1.5 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </>
          )}

          {newType === "text" && (
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block text-xs font-medium text-slate-300">Initial Text Value</label>
              <input
                type="text"
                value={newValueText}
                onChange={(e) => setNewValueText(e.target.value)}
                placeholder="Enter text value"
                className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-1.5 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          )}

          <div className="sm:col-span-2 lg:col-span-3">
            <label className="block text-xs font-medium text-slate-300">
              Attribute Description / Interpretation
            </label>
            <input
              type="text"
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              placeholder="Explain what this attribute represents and how it affects the character..."
              className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-1.5 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        {formError && <p className="mt-2.5 text-xs text-rose-400">{formError}</p>}

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={addCustomAttribute}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-500"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Custom Attribute
          </button>
        </div>
      </div>

      {/* Configured Custom Attributes List (All Fields Editable) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-100">
            Configured Flexible & Custom Attributes ({attributes.length})
          </h3>
        </div>

        {attributes.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 bg-[#101520]/60 p-6 text-center text-xs text-slate-400">
            No flexible/custom attributes added yet. Add from the starter catalog or define a custom
            attribute above.
          </div>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {attributes.map((attr) => {
              const min = attr.min_value ?? 0;
              const max = attr.max_value ?? 100;
              const numericVal =
                typeof attr.value === "number" ? attr.value : Number(attr.value) || min;

              return (
                <div
                  key={attr.id}
                  className="rounded-xl border border-slate-800 bg-[#101520] p-4 space-y-3"
                >
                  <div className="grid gap-2 sm:grid-cols-3">
                    <div>
                      <label className="block text-[11px] text-slate-400">Name</label>
                      <input
                        type="text"
                        value={attr.name}
                        onChange={(e) => updateAttribute(attr.id, { name: e.target.value })}
                        className="mt-0.5 w-full rounded-md border border-slate-800 bg-[#0b0e14] px-2.5 py-1 text-xs font-medium text-slate-100 focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400">Category</label>
                      <input
                        type="text"
                        value={attr.category}
                        onChange={(e) => updateAttribute(attr.id, { category: e.target.value })}
                        className="mt-0.5 w-full rounded-md border border-slate-800 bg-[#0b0e14] px-2.5 py-1 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400">Type</label>
                      <select
                        value={attr.attribute_type}
                        onChange={(e) =>
                          updateAttribute(attr.id, {
                            attribute_type: e.target.value as CustomAttributeType,
                          })
                        }
                        className="mt-0.5 w-full rounded-md border border-slate-800 bg-[#0b0e14] px-2 py-1 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
                      >
                        <option value="numeric">numeric</option>
                        <option value="boolean">boolean</option>
                        <option value="categorical">categorical</option>
                        <option value="text">text</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400">Description</label>
                    <input
                      type="text"
                      value={attr.description}
                      onChange={(e) => updateAttribute(attr.id, { description: e.target.value })}
                      placeholder="Explain what this attribute represents"
                      className="mt-0.5 w-full rounded-md border border-slate-800 bg-[#0b0e14] px-2.5 py-1 text-xs text-slate-300 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  {attr.attribute_type === "numeric" && (
                    <div className="space-y-2 rounded-lg border border-slate-800/80 bg-[#0b0e14]/60 p-3">
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="block text-[10px] text-slate-400">Min</label>
                          <input
                            type="number"
                            value={min}
                            onChange={(e) => {
                              const nextMin = Number(e.target.value);
                              if (!Number.isNaN(nextMin)) {
                                updateAttribute(attr.id, { min_value: nextMin });
                              }
                            }}
                            className="mt-0.5 w-full rounded border border-slate-800 bg-[#101520] px-2 py-1 font-mono text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-400">Max</label>
                          <input
                            type="number"
                            value={max}
                            onChange={(e) => {
                              const nextMax = Number(e.target.value);
                              if (!Number.isNaN(nextMax)) {
                                updateAttribute(attr.id, { max_value: nextMax });
                              }
                            }}
                            className="mt-0.5 w-full rounded border border-slate-800 bg-[#101520] px-2 py-1 font-mono text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-400">Value</label>
                          <input
                            type="number"
                            value={numericVal}
                            min={min}
                            max={max}
                            onChange={(e) => {
                              const parsed = Number(e.target.value);
                              if (!Number.isNaN(parsed)) {
                                updateAttribute(attr.id, {
                                  value: Math.min(max, Math.max(min, parsed)),
                                });
                              }
                            }}
                            className="mt-0.5 w-full rounded border border-slate-800 bg-[#101520] px-2 py-1 font-mono text-xs text-indigo-300 focus:border-indigo-500 focus:outline-none"
                          />
                        </div>
                      </div>
                      <input
                        type="range"
                        min={min}
                        max={max}
                        value={Math.min(max, Math.max(min, numericVal))}
                        onChange={(e) =>
                          updateAttribute(attr.id, { value: Number(e.target.value) })
                        }
                        className="studio-slider w-full"
                      />
                    </div>
                  )}

                  {attr.attribute_type === "boolean" && (
                    <div className="flex items-center justify-between rounded-lg border border-slate-800/80 bg-[#0b0e14]/60 px-3 py-2">
                      <span className="text-xs text-slate-300">Current Boolean State</span>
                      <button
                        type="button"
                        onClick={() => updateAttribute(attr.id, { value: !Boolean(attr.value) })}
                        className={`rounded-md px-3 py-1 font-mono text-xs font-medium transition ${
                          Boolean(attr.value)
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                            : "bg-slate-800 text-slate-300 border border-slate-700"
                        }`}
                      >
                        {Boolean(attr.value) ? "TRUE" : "FALSE"}
                      </button>
                    </div>
                  )}

                  {attr.attribute_type === "categorical" && (
                    <div className="grid gap-2 sm:grid-cols-2 rounded-lg border border-slate-800/80 bg-[#0b0e14]/60 p-3">
                      <div>
                        <label className="block text-[10px] text-slate-400">
                          Options (comma-separated)
                        </label>
                        <input
                          type="text"
                          value={attr.options.join(", ")}
                          onChange={(e) =>
                            updateAttribute(attr.id, {
                              options: e.target.value
                                .split(",")
                                .map((s) => s.trim())
                                .filter(Boolean),
                            })
                          }
                          className="mt-0.5 w-full rounded border border-slate-800 bg-[#101520] px-2 py-1 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-400">Selected Value</label>
                        {attr.options.length > 0 ? (
                          <select
                            value={String(attr.value)}
                            onChange={(e) => updateAttribute(attr.id, { value: e.target.value })}
                            className="mt-0.5 w-full rounded border border-slate-800 bg-[#101520] px-2 py-1 text-xs text-indigo-300 focus:border-indigo-500 focus:outline-none"
                          >
                            {attr.options.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type="text"
                            value={String(attr.value)}
                            onChange={(e) => updateAttribute(attr.id, { value: e.target.value })}
                            className="mt-0.5 w-full rounded border border-slate-800 bg-[#101520] px-2 py-1 text-xs text-indigo-300 focus:border-indigo-500 focus:outline-none"
                          />
                        )}
                      </div>
                    </div>
                  )}

                  {attr.attribute_type === "text" && (
                    <div className="rounded-lg border border-slate-800/80 bg-[#0b0e14]/60 p-3">
                      <label className="block text-[10px] text-slate-400">Text Value</label>
                      <input
                        type="text"
                        value={String(attr.value)}
                        onChange={(e) => updateAttribute(attr.id, { value: e.target.value })}
                        className="mt-0.5 w-full rounded border border-slate-800 bg-[#101520] px-2 py-1 text-xs text-slate-100 focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-800/70">
                    <button
                      type="button"
                      onClick={() => resetAttribute(attr)}
                      className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => removeAttribute(attr.id)}
                      className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] text-rose-400 hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-3 w-3" />
                      Remove
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};


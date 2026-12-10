import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { CORE_PERSONALITY_TRAIT_META } from "../data/attributeCatalog";
import { CustomAttributeBuilder } from "./CustomAttributeBuilder";
import { RangeSliderField } from "./RangeSliderField";
import { TagListInput } from "./TagListInput";
import { npcService } from "../services/npcService";
import {
  CoreTraitKey,
  GoalItem,
  MemoryBucket,
  MemoryEntry,
  NPCCharacter,
  NPCCreatePayload,
  Relationship,
} from "../types/npc";
import { createDefaultNPCPayload, createDefaultPersonality } from "../utils/npcDefaults";

type SectionKey =
  | "identity"
  | "personality"
  | "psychology"
  | "knowledge"
  | "behaviour"
  | "goals"
  | "dynamic_state"
  | "memory"
  | "relationships"
  | "summary";

const SECTIONS: Array<{ key: SectionKey; label: string; short: string }> = [
  { key: "identity", label: "A. Identity & Backstory", short: "Identity" },
  { key: "personality", label: "B. Personality & Attributes", short: "Personality" },
  { key: "psychology", label: "C. Psychology", short: "Psychology" },
  { key: "knowledge", label: "D. Knowledge", short: "Knowledge" },
  { key: "behaviour", label: "E. Behaviour", short: "Behaviour" },
  { key: "goals", label: "F. Goals", short: "Goals" },
  { key: "dynamic_state", label: "G. Dynamic State", short: "State" },
  { key: "memory", label: "H. Memory", short: "Memory" },
  { key: "relationships", label: "I. Relationships", short: "Relationships" },
  { key: "summary", label: "Summary & Save", short: "Summary" },
];

interface CharacterFormStudioProps {
  mode: "create" | "edit";
  initialPayload: NPCCreatePayload;
  existingNpcId?: string;
  submitting: boolean;
  onSubmit: (payload: NPCCreatePayload) => Promise<void>;
  onCancel: () => void;
}

export const CharacterFormStudio: React.FC<CharacterFormStudioProps> = ({
  mode,
  initialPayload,
  existingNpcId,
  submitting,
  onSubmit,
  onCancel,
}) => {
  const [form, setForm] = useState<NPCCreatePayload>(initialPayload);
  const [activeSection, setActiveSection] = useState<SectionKey>("identity");
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [existingNPCs, setExistingNPCs] = useState<NPCCharacter[]>([]);

  // Draft for adding simple key:value custom_traits on PersonalityProfile
  const [customTraitKey, setCustomTraitKey] = useState("");
  const [customTraitVal, setCustomTraitVal] = useState(50);

  useEffect(() => {
    setForm(initialPayload);
  }, [initialPayload]);

  useEffect(() => {
    let active = true;
    npcService
      .listNPCs({ limit: 500 })
      .then((list) => {
        if (active) setExistingNPCs(list);
      })
      .catch(() => {
        // Optional helper list; form remains usable even if empty
      });
    return () => {
      active = false;
    };
  }, []);

  const currentIdx = SECTIONS.findIndex((s) => s.key === activeSection);

  const validateForm = (payload: NPCCreatePayload): string[] => {
    const errs: string[] = [];
    if (!payload.identity.name.trim()) errs.push("Identity: Character name is required.");
    if (!payload.identity.species.trim()) errs.push("Identity: Species is required.");
    if (!payload.identity.role.trim()) errs.push("Identity: Role is required.");
    if (Number.isNaN(payload.identity.age) || payload.identity.age < 0) {
      errs.push("Identity: Age must be a non-negative number.");
    }

    for (const meta of CORE_PERSONALITY_TRAIT_META) {
      const val = payload.personality[meta.key];
      if (val < 0 || val > 100) {
        errs.push(`Personality: ${meta.label} must be between 0 and 100.`);
      }
    }

    const seenAttr = new Set<string>();
    for (const attr of payload.custom_attributes) {
      if (!attr.name.trim()) errs.push("Custom Attributes: Every attribute must have a name.");
      if (!attr.category.trim()) {
        errs.push(`Custom Attributes: '${attr.name || "unnamed"}' must have a category.`);
      }
      const key = `${attr.category.toLowerCase()}::${attr.name.toLowerCase()}`;
      if (seenAttr.has(key)) {
        errs.push(
          `Custom Attributes: Duplicate attribute '${attr.name}' in category '${attr.category}'.`
        );
      }
      seenAttr.add(key);

      if (attr.attribute_type === "numeric") {
        const min = attr.min_value;
        const max = attr.max_value;
        const val = Number(attr.value);
        if (Number.isNaN(val)) {
          errs.push(`Custom Attributes: '${attr.name}' must be a valid number.`);
        }
        if (min !== null && max !== null && min > max) {
          errs.push(`Custom Attributes: '${attr.name}' has min_value > max_value.`);
        }
        if (min !== null && val < min) {
          errs.push(`Custom Attributes: '${attr.name}' value (${val}) is below min (${min}).`);
        }
        if (max !== null && val > max) {
          errs.push(`Custom Attributes: '${attr.name}' value (${val}) exceeds max (${max}).`);
        }
      }
    }

    for (const rel of payload.relationships) {
      if (!rel.target_npc_id.trim()) {
        errs.push("Relationships: Target NPC ID is required for every relationship.");
      }
      if (!rel.relationship_type.trim()) {
        errs.push("Relationships: Relationship type is required.");
      }
      if (existingNpcId && rel.target_npc_id === existingNpcId) {
        errs.push("Relationships: An NPC cannot have a relationship targeting itself.");
      }
    }

    return errs;
  };

  const handleSave = async () => {
    const errs = validateForm(form);
    setValidationErrors(errs);
    if (errs.length > 0) {
      setActiveSection("summary");
      return;
    }

    const cleaned: NPCCreatePayload = {
      ...form,
      identity: {
        ...form.identity,
        id:
          mode === "create"
            ? form.identity.id?.trim() || undefined
            : existingNpcId || form.identity.id,
        gender: form.identity.gender?.trim() ? form.identity.gender.trim() : null,
      },
    };
    await onSubmit(cleaned);
  };

  const handleResetAll = () => {
    setValidationErrors([]);
    setForm(mode === "edit" ? initialPayload : createDefaultNPCPayload());
  };

  const updateIdentity = (patch: Partial<NPCCreatePayload["identity"]>) => {
    setForm((prev) => ({ ...prev, identity: { ...prev.identity, ...patch } }));
  };

  const updatePersonalityTrait = (key: CoreTraitKey, value: number) => {
    setForm((prev) => ({
      ...prev,
      personality: { ...prev.personality, [key]: value },
    }));
  };

  const addPersonalityCustomTrait = () => {
    const key = customTraitKey.trim();
    if (!key) return;
    if (CORE_PERSONALITY_TRAIT_META.some((m) => m.key === key.toLowerCase())) {
      setValidationErrors([
        `Core custom trait '${key}' conflicts with built-in personality trait '${key.toLowerCase()}'.`,
      ]);
      return;
    }
    setForm((prev) => ({
      ...prev,
      personality: {
        ...prev.personality,
        custom_traits: { ...prev.personality.custom_traits, [key]: customTraitVal },
      },
    }));
    setCustomTraitKey("");
    setCustomTraitVal(50);
  };

  const emotionalAttributes = useMemo(
    () => form.custom_attributes.filter((a) => a.category.toLowerCase() === "emotional"),
    [form.custom_attributes]
  );

  const otherAttributes = useMemo(
    () => form.custom_attributes.filter((a) => a.category.toLowerCase() !== "emotional"),
    [form.custom_attributes]
  );

  const totalGoalsCount =
    form.goals.long_term.length +
    form.goals.short_term.length +
    form.goals.active_goals.length +
    form.goals.completed_goals.length;

  const totalMemoryCount =
    form.memory.short_term.length +
    form.memory.long_term.length +
    form.memory.important_events.length +
    form.memory.learned_information.length;

  const otherAvailableNPCs = useMemo(
    () => existingNPCs.filter((n) => n.identity.id !== (existingNpcId ?? form.identity.id)),
    [existingNPCs, existingNpcId, form.identity.id]
  );

  return (
    <div className="space-y-5">
      {/* Step / Section Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-800/90 bg-[#101520] p-2">
        {SECTIONS.map((sec, index) => {
          const active = sec.key === activeSection;
          return (
            <button
              key={sec.key}
              type="button"
              onClick={() => setActiveSection(sec.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                active
                  ? "bg-indigo-600 text-white"
                  : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-200"
              }`}
            >
              <span className="hidden sm:inline">{sec.label}</span>
              <span className="sm:hidden">
                {index + 1}. {sec.short}
              </span>
            </button>
          );
        })}
      </div>

      {validationErrors.length > 0 && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/20 p-4">
          <div className="flex items-center gap-2 text-sm font-medium text-rose-200">
            <AlertCircle className="h-4 w-4 text-rose-400" />
            Please resolve the following validation errors before saving:
          </div>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-rose-300">
            {validationErrors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Main Editor + Live Character Preview */}
      <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
        <div className="space-y-5 min-w-0">
          {/* SECTION A: IDENTITY & NARRATIVE */}
          {activeSection === "identity" && (
            <div className="space-y-5 rounded-xl border border-slate-800/90 bg-[#101520] p-5">
              <div className="border-b border-slate-800/80 pb-3">
                <h2 className="text-sm font-semibold text-slate-100">
                  Identity &amp; Comprehensive Character Description
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Define core identity fields and long-form narrative history for any species, role,
                  or setting.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300">
                    Character Name *
                  </label>
                  <input
                    type="text"
                    value={form.identity.name}
                    onChange={(e) => updateIdentity({ name: e.target.value })}
                    placeholder="e.g., Arin, Vesper-7"
                    className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300">Age *</label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={form.identity.age}
                    onChange={(e) =>
                      updateIdentity({ age: Math.max(0, Number(e.target.value) || 0) })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-2 font-mono text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300">Gender</label>
                  <input
                    type="text"
                    value={form.identity.gender ?? ""}
                    onChange={(e) => updateIdentity({ gender: e.target.value || null })}
                    placeholder="Optional (e.g., non-binary, female)"
                    className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300">Species *</label>
                  <input
                    type="text"
                    value={form.identity.species}
                    onChange={(e) => updateIdentity({ species: e.target.value })}
                    placeholder="e.g., Human, Synthetic, Leviathan"
                    className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300">Role *</label>
                  <input
                    type="text"
                    value={form.identity.role}
                    onChange={(e) => updateIdentity({ role: e.target.value })}
                    placeholder="e.g., Merchant, Telemetry Officer"
                    className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300">
                    Custom NPC ID {mode === "edit" ? "(Locked)" : "(Optional)"}
                  </label>
                  <input
                    type="text"
                    disabled={mode === "edit"}
                    value={form.identity.id ?? ""}
                    onChange={(e) => updateIdentity({ id: e.target.value })}
                    placeholder="Auto-generated UUID if blank"
                    className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-2 font-mono text-xs text-slate-200 disabled:opacity-60 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-slate-800/80 bg-[#0b0e14]/70 px-3.5 py-2.5">
                <div>
                  <div className="text-xs font-medium text-slate-200">Active Character Status</div>
                  <div className="text-[11px] text-slate-400">
                    Controls metadata.is_active flag in backend storage.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      metadata: {
                        ...prev.metadata,
                        is_active: !(prev.metadata?.is_active ?? true),
                      },
                    }))
                  }
                  className={`rounded-lg border px-3 py-1 text-xs font-medium transition ${
                    form.metadata?.is_active ?? true
                      ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                      : "border-slate-700 bg-slate-800 text-slate-400"
                  }`}
                >
                  {form.metadata?.is_active ?? true ? "Active" : "Inactive"}
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-300">
                    Character Description
                  </label>
                  <textarea
                    rows={3}
                    value={form.identity.character_description}
                    onChange={(e) => updateIdentity({ character_description: e.target.value })}
                    placeholder="Concise overview of who this character is, demeanor, and presence..."
                    className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300">
                    Background Summary
                  </label>
                  <textarea
                    rows={3}
                    value={form.identity.background}
                    onChange={(e) => updateIdentity({ background: e.target.value })}
                    placeholder="Brief summary of upbringing or social origin..."
                    className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300">
                  Detailed Backstory (Long-Form)
                </label>
                <textarea
                  rows={5}
                  value={form.identity.backstory}
                  onChange={(e) => updateIdentity({ backstory: e.target.value })}
                  placeholder="Write the character's full narrative backstory, turning points, and history..."
                  className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-2 text-sm leading-relaxed text-slate-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-300">
                    Childhood &amp; Upbringing
                  </label>
                  <textarea
                    rows={3}
                    value={form.identity.childhood_upbringing}
                    onChange={(e) => updateIdentity({ childhood_upbringing: e.target.value })}
                    placeholder="Early environment, education, formative circumstances..."
                    className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300">
                    Family &amp; Important People
                  </label>
                  <textarea
                    rows={3}
                    value={form.identity.family_and_important_people}
                    onChange={(e) =>
                      updateIdentity({ family_and_important_people: e.target.value })
                    }
                    placeholder="Relatives, mentors, rivals, or formative companions..."
                    className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300">
                    Past Experiences
                  </label>
                  <textarea
                    rows={3}
                    value={form.identity.past_experiences}
                    onChange={(e) => updateIdentity({ past_experiences: e.target.value })}
                    placeholder="Key career chapters, hardships, travels, or training..."
                    className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300">
                    Important Life Events
                  </label>
                  <textarea
                    rows={3}
                    value={form.identity.important_life_events}
                    onChange={(e) => updateIdentity({ important_life_events: e.target.value })}
                    placeholder="Major defining milestones that altered their trajectory..."
                    className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300">
                  Ambitions &amp; Motivations (Narrative)
                </label>
                <textarea
                  rows={3}
                  value={form.identity.ambitions_and_motivations}
                  onChange={(e) => updateIdentity({ ambitions_and_motivations: e.target.value })}
                  placeholder="What drives this character forward over the short and long term..."
                  className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* SECTION B: PERSONALITY & FLEXIBLE ATTRIBUTE SYSTEM */}
          {activeSection === "personality" && (
            <div className="space-y-6">
              <div className="rounded-xl border border-slate-800/90 bg-[#101520] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-100">
                      Core Personality Traits (0–100)
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-400">
                      All 15 standardized backend personality dimensions. Every trait is editable.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        personality: {
                          ...createDefaultPersonality(),
                          custom_traits: prev.personality.custom_traits,
                          descriptive_labels: prev.personality.descriptive_labels,
                        },
                      }))
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-[#0b0e14] px-2.5 py-1 text-xs text-slate-300 hover:border-slate-700"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset Core Traits (50)
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {CORE_PERSONALITY_TRAIT_META.map((meta) => (
                    <RangeSliderField
                      key={meta.key}
                      label={meta.label}
                      description={meta.description}
                      value={form.personality[meta.key]}
                      min={0}
                      max={100}
                      onChange={(val) => updatePersonalityTrait(meta.key, val)}
                      onReset={() => updatePersonalityTrait(meta.key, 50)}
                    />
                  ))}
                </div>

                <div className="grid gap-4 border-t border-slate-800/80 pt-4 sm:grid-cols-2">
                  <TagListInput
                    label="Descriptive Personality Labels"
                    description="Concise qualitative descriptors (e.g., pragmatic, guarded, inquisitive)."
                    items={form.personality.descriptive_labels}
                    onChange={(items) =>
                      setForm((prev) => ({
                        ...prev,
                        personality: { ...prev.personality, descriptive_labels: items },
                      }))
                    }
                  />

                  <div className="space-y-2">
                    <label className="block text-xs font-medium text-slate-200">
                      Personality Numeric Custom Traits (0–100)
                    </label>
                    <p className="text-[11px] text-slate-400">
                      Stored directly in <code className="font-mono">personality.custom_traits</code>.
                    </p>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={customTraitKey}
                        onChange={(e) => setCustomTraitKey(e.target.value)}
                        placeholder="Trait key (e.g., stoicism)"
                        className="w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-2.5 py-1.5 text-xs text-slate-100 focus:border-indigo-500 focus:outline-none"
                      />
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={customTraitVal}
                        onChange={(e) =>
                          setCustomTraitVal(Math.min(100, Math.max(0, Number(e.target.value) || 0)))
                        }
                        className="w-20 rounded-lg border border-slate-800 bg-[#0b0e14] px-2 py-1.5 font-mono text-xs text-indigo-300 focus:border-indigo-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={addPersonalityCustomTrait}
                        className="rounded-lg border border-slate-700 bg-[#141b29] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-[#1a2334]"
                      >
                        Add
                      </button>
                    </div>
                    {Object.entries(form.personality.custom_traits).map(([key, val]) => (
                      <div key={key} className="flex items-center gap-2 pt-1">
                        <span className="w-36 truncate font-mono text-xs text-slate-300">{key}</span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={val}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              personality: {
                                ...prev.personality,
                                custom_traits: {
                                  ...prev.personality.custom_traits,
                                  [key]: Number(e.target.value),
                                },
                              },
                            }))
                          }
                          className="studio-slider flex-1"
                        />
                        <span className="w-8 text-right font-mono text-xs text-indigo-300">
                          {val}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const next = { ...form.personality.custom_traits };
                            delete next[key];
                            setForm((prev) => ({
                              ...prev,
                              personality: { ...prev.personality, custom_traits: next },
                            }));
                          }}
                          className="rounded p-1 text-slate-400 hover:text-rose-400"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Flexible Starter + Unlimited Custom Attributes */}
              <CustomAttributeBuilder
                attributes={form.custom_attributes}
                onChange={(attrs) => setForm((prev) => ({ ...prev, custom_attributes: attrs }))}
              />
            </div>
          )}

          {/* SECTION C: PSYCHOLOGY */}
          {activeSection === "psychology" && (
            <div className="rounded-xl border border-slate-800/90 bg-[#101520] p-5 space-y-5">
              <div className="border-b border-slate-800/80 pb-3">
                <h2 className="text-sm font-semibold text-slate-100">Psychology Profile</h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Values, subjective beliefs (kept separate from verified facts), motivations,
                  fears, and decision dynamics.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <TagListInput
                  label="Values"
                  items={form.psychology.values}
                  onChange={(values) =>
                    setForm((prev) => ({ ...prev, psychology: { ...prev.psychology, values } }))
                  }
                />
                <TagListInput
                  label="Beliefs"
                  description="Subjective convictions, separate from Knowledge.known_facts."
                  items={form.psychology.beliefs}
                  onChange={(beliefs) =>
                    setForm((prev) => ({ ...prev, psychology: { ...prev.psychology, beliefs } }))
                  }
                />
                <TagListInput
                  label="Motivations"
                  items={form.psychology.motivations}
                  onChange={(motivations) =>
                    setForm((prev) => ({
                      ...prev,
                      psychology: { ...prev.psychology, motivations },
                    }))
                  }
                />
                <TagListInput
                  label="Fears"
                  items={form.psychology.fears}
                  onChange={(fears) =>
                    setForm((prev) => ({ ...prev, psychology: { ...prev.psychology, fears } }))
                  }
                />
                <TagListInput
                  label="Strengths"
                  items={form.psychology.strengths}
                  onChange={(strengths) =>
                    setForm((prev) => ({ ...prev, psychology: { ...prev.psychology, strengths } }))
                  }
                />
                <TagListInput
                  label="Weaknesses"
                  items={form.psychology.weaknesses}
                  onChange={(weaknesses) =>
                    setForm((prev) => ({
                      ...prev,
                      psychology: { ...prev.psychology, weaknesses },
                    }))
                  }
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-300">
                    Moral Alignment
                  </label>
                  <input
                    type="text"
                    value={form.psychology.moral_alignment}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        psychology: { ...prev.psychology, moral_alignment: e.target.value },
                      }))
                    }
                    placeholder="e.g., Neutral, Pragmatic, Lawful Good"
                    className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300">
                    Decision Style
                  </label>
                  <input
                    type="text"
                    value={form.psychology.decision_style}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        psychology: { ...prev.psychology, decision_style: e.target.value },
                      }))
                    }
                    placeholder="e.g., Cautious, Analytical, Impulsive"
                    className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <RangeSliderField
                  label="Risk Tolerance"
                  description="Willingness to accept uncertainty or danger."
                  value={form.psychology.risk_tolerance}
                  onChange={(risk_tolerance) =>
                    setForm((prev) => ({
                      ...prev,
                      psychology: { ...prev.psychology, risk_tolerance },
                    }))
                  }
                  onReset={() =>
                    setForm((prev) => ({
                      ...prev,
                      psychology: { ...prev.psychology, risk_tolerance: 50 },
                    }))
                  }
                />
                <RangeSliderField
                  label="Emotional Control"
                  description="Ability to regulate outward emotional reactions."
                  value={form.psychology.emotional_control}
                  onChange={(emotional_control) =>
                    setForm((prev) => ({
                      ...prev,
                      psychology: { ...prev.psychology, emotional_control },
                    }))
                  }
                  onReset={() =>
                    setForm((prev) => ({
                      ...prev,
                      psychology: { ...prev.psychology, emotional_control: 50 },
                    }))
                  }
                />
              </div>
            </div>
          )}

          {/* SECTION D: KNOWLEDGE */}
          {activeSection === "knowledge" && (
            <div className="space-y-4">
              <KnowledgeSectionEditor
                knowledge={form.knowledge}
                onChange={(knowledge) => setForm((prev) => ({ ...prev, knowledge }))}
              />
            </div>
          )}

          {/* SECTION E: BEHAVIOUR */}
          {activeSection === "behaviour" && (
            <div className="rounded-xl border border-slate-800/90 bg-[#101520] p-5 space-y-5">
              <div className="border-b border-slate-800/80 pb-3">
                <h2 className="text-sm font-semibold text-slate-100">Behavioural Tendencies</h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Configure communication, conflict response, deception, forgiveness, and priority
                  order.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-300">
                    Communication Style
                  </label>
                  <input
                    type="text"
                    value={form.behaviour.communication_style}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        behaviour: { ...prev.behaviour, communication_style: e.target.value },
                      }))
                    }
                    placeholder="e.g., Measured and polite, Blunt, Formal"
                    className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300">
                    Conflict Response
                  </label>
                  <input
                    type="text"
                    value={form.behaviour.conflict_response}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        behaviour: { ...prev.behaviour, conflict_response: e.target.value },
                      }))
                    }
                    placeholder="e.g., Negotiate, De-escalate, Confront"
                    className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <RangeSliderField
                  label="Deception Tendency"
                  value={form.behaviour.deception_tendency}
                  onChange={(deception_tendency) =>
                    setForm((prev) => ({
                      ...prev,
                      behaviour: { ...prev.behaviour, deception_tendency },
                    }))
                  }
                  onReset={() =>
                    setForm((prev) => ({
                      ...prev,
                      behaviour: { ...prev.behaviour, deception_tendency: 50 },
                    }))
                  }
                />
                <RangeSliderField
                  label="Forgiveness Level"
                  value={form.behaviour.forgiveness_level}
                  onChange={(forgiveness_level) =>
                    setForm((prev) => ({
                      ...prev,
                      behaviour: { ...prev.behaviour, forgiveness_level },
                    }))
                  }
                  onReset={() =>
                    setForm((prev) => ({
                      ...prev,
                      behaviour: { ...prev.behaviour, forgiveness_level: 50 },
                    }))
                  }
                />
                <RangeSliderField
                  label="Adaptability"
                  value={form.behaviour.adaptability}
                  onChange={(adaptability) =>
                    setForm((prev) => ({
                      ...prev,
                      behaviour: { ...prev.behaviour, adaptability },
                    }))
                  }
                  onReset={() =>
                    setForm((prev) => ({
                      ...prev,
                      behaviour: { ...prev.behaviour, adaptability: 50 },
                    }))
                  }
                />
              </div>

              <TagListInput
                label="Goal Priority Order"
                description="Ordered list of goal categories or identifiers prioritized by the NPC."
                items={form.behaviour.goal_priority}
                onChange={(goal_priority) =>
                  setForm((prev) => ({
                    ...prev,
                    behaviour: { ...prev.behaviour, goal_priority },
                  }))
                }
              />
            </div>
          )}

          {/* SECTION F: GOALS */}
          {activeSection === "goals" && (
            <GoalsSectionEditor
              goals={form.goals}
              onChange={(goals) => setForm((prev) => ({ ...prev, goals }))}
            />
          )}

          {/* SECTION G: DYNAMIC STATE */}
          {activeSection === "dynamic_state" && (
            <div className="rounded-xl border border-slate-800/90 bg-[#101520] p-5 space-y-5">
              <div className="border-b border-slate-800/80 pb-3">
                <h2 className="text-sm font-semibold text-slate-100">
                  Initial / Current Dynamic State
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Volatile runtime attributes stored separately from persistent character identity and
                  traits.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-300">
                    Current Emotion
                  </label>
                  <input
                    type="text"
                    value={form.dynamic_state.current_emotion}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        dynamic_state: { ...prev.dynamic_state, current_emotion: e.target.value },
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300">Mood</label>
                  <input
                    type="text"
                    value={form.dynamic_state.mood}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        dynamic_state: { ...prev.dynamic_state, mood: e.target.value },
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300">
                    Current Activity
                  </label>
                  <input
                    type="text"
                    value={form.dynamic_state.current_activity}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        dynamic_state: { ...prev.dynamic_state, current_activity: e.target.value },
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300">
                    Current Location
                  </label>
                  <input
                    type="text"
                    value={form.dynamic_state.current_location}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        dynamic_state: { ...prev.dynamic_state, current_location: e.target.value },
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <RangeSliderField
                  label="Emotion Intensity"
                  value={form.dynamic_state.emotion_intensity}
                  onChange={(emotion_intensity) =>
                    setForm((prev) => ({
                      ...prev,
                      dynamic_state: { ...prev.dynamic_state, emotion_intensity },
                    }))
                  }
                />
                <RangeSliderField
                  label="Health"
                  value={form.dynamic_state.health}
                  onChange={(health) =>
                    setForm((prev) => ({
                      ...prev,
                      dynamic_state: { ...prev.dynamic_state, health },
                    }))
                  }
                />
                <RangeSliderField
                  label="Energy"
                  value={form.dynamic_state.energy}
                  onChange={(energy) =>
                    setForm((prev) => ({
                      ...prev,
                      dynamic_state: { ...prev.dynamic_state, energy },
                    }))
                  }
                />
                <RangeSliderField
                  label="Stress"
                  value={form.dynamic_state.stress}
                  onChange={(stress) =>
                    setForm((prev) => ({
                      ...prev,
                      dynamic_state: { ...prev.dynamic_state, stress },
                    }))
                  }
                />
              </div>
            </div>
          )}

          {/* SECTION H: MEMORY */}
          {activeSection === "memory" && (
            <MemorySectionEditor
              memory={form.memory}
              onChange={(memory) => setForm((prev) => ({ ...prev, memory }))}
            />
          )}

          {/* SECTION I: RELATIONSHIPS */}
          {activeSection === "relationships" && (
            <RelationshipsSectionEditor
              relationships={form.relationships}
              availableNPCs={otherAvailableNPCs}
              onChange={(relationships) => setForm((prev) => ({ ...prev, relationships }))}
            />
          )}

          {/* SUMMARY & SAVE */}
          {activeSection === "summary" && (
            <div className="rounded-xl border border-slate-800/90 bg-[#101520] p-5 space-y-4">
              <div className="border-b border-slate-800/80 pb-3">
                <h2 className="text-sm font-semibold text-slate-100">
                  Pre-Save Character Validation &amp; Schema Summary
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Review your structured character definition before submitting to the backend API.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-3 text-xs">
                <div className="rounded-lg border border-slate-800 bg-[#0b0e14] p-3">
                  <div className="text-slate-400">Identity</div>
                  <div className="mt-1 font-medium text-slate-100">
                    {form.identity.name || "Unnamed"} ({form.identity.species || "—"})
                  </div>
                  <div className="text-slate-400">{form.identity.role || "No role"}</div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#0b0e14] p-3">
                  <div className="text-slate-400">Attributes &amp; Goals</div>
                  <div className="mt-1 font-mono text-slate-200">
                    {form.custom_attributes.length} flexible attributes
                  </div>
                  <div className="font-mono text-slate-400">{totalGoalsCount} structured goals</div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#0b0e14] p-3">
                  <div className="text-slate-400">Memory &amp; Relationships</div>
                  <div className="mt-1 font-mono text-slate-200">{totalMemoryCount} memories</div>
                  <div className="font-mono text-slate-400">
                    {form.relationships.length} relationships
                  </div>
                </div>
              </div>

              <div>
                <div className="mb-1.5 text-xs font-medium text-slate-300">
                  JSON Payload Preview (Exact Backend Schema)
                </div>
                <pre className="max-h-72 overflow-auto rounded-lg border border-slate-800 bg-[#0b0e14] p-3 font-mono text-[11px] text-slate-300">
                  {JSON.stringify(form, null, 2)}
                </pre>
              </div>
            </div>
          )}

          {/* Footer Navigation & Save Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800/90 bg-[#101520] px-4 py-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentIdx <= 0}
                onClick={() => setActiveSection(SECTIONS[currentIdx - 1].key)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-slate-700 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Previous
              </button>
              <button
                type="button"
                disabled={currentIdx >= SECTIONS.length - 1}
                onClick={() => setActiveSection(SECTIONS[currentIdx + 1].key)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-slate-700 disabled:opacity-40"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleResetAll}
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-slate-700"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
              <button
                type="button"
                onClick={onCancel}
                disabled={submitting}
                className="rounded-lg border border-slate-700 bg-slate-800/60 px-3.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50"
              >
                {submitting ? (
                  <span>Saving...</span>
                ) : (
                  <>
                    {mode === "create" ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Save className="h-3.5 w-3.5" />
                    )}
                    <span>{mode === "create" ? "Save Character" : "Save Changes"}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Live Character Preview Sidebar */}
        <aside className="space-y-4">
          <div className="sticky top-20 rounded-xl border border-slate-800/90 bg-[#101520] p-4 space-y-4">
            <div className="border-b border-slate-800/80 pb-2.5">
              <div className="text-[11px] font-mono uppercase tracking-wider text-indigo-400">
                Live Character Preview
              </div>
              <div className="mt-1 text-base font-semibold text-slate-100">
                {form.identity.name || "Unnamed Character"}
              </div>
              <div className="text-xs text-slate-400">
                {form.identity.role || "Role unset"} · {form.identity.species || "Species unset"} ·
                Age {form.identity.age}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-medium text-slate-400">Backstory &amp; Description</div>
              <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-slate-300">
                {form.identity.character_description ||
                  form.identity.backstory ||
                  form.identity.background ||
                  "No backstory written yet."}
              </p>
            </div>

            <div>
              <div className="text-[11px] font-medium text-slate-400">
                Top Personality Characteristics
              </div>
              <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                {CORE_PERSONALITY_TRAIT_META.map((m) => ({
                  label: m.label,
                  val: form.personality[m.key],
                }))
                  .sort((a, b) => b.val - a.val)
                  .slice(0, 6)
                  .map((t) => (
                    <div
                      key={t.label}
                      className="flex items-center justify-between rounded border border-slate-800 bg-[#0b0e14] px-2 py-1 text-[11px]"
                    >
                      <span className="truncate text-slate-300">{t.label}</span>
                      <span className="font-mono text-indigo-300">{t.val}</span>
                    </div>
                  ))}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-medium text-slate-400">
                Emotional Characteristics
              </div>
              <div className="mt-1 text-xs text-slate-300">
                State:{" "}
                <span className="capitalize text-slate-100">
                  {form.dynamic_state.current_emotion || "neutral"}
                </span>{" "}
                ({form.dynamic_state.emotion_intensity}) · Mood:{" "}
                <span className="text-slate-200">{form.dynamic_state.mood || "neutral"}</span>
              </div>
              {emotionalAttributes.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {emotionalAttributes.map((attr) => (
                    <span
                      key={attr.id}
                      className="rounded border border-slate-800 bg-[#0b0e14] px-2 py-0.5 text-[11px] text-slate-300"
                    >
                      {attr.name}: <span className="font-mono text-indigo-300">{String(attr.value)}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {otherAttributes.length > 0 && (
              <div>
                <div className="text-[11px] font-medium text-slate-400">
                  Custom Attributes ({otherAttributes.length})
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {otherAttributes.slice(0, 8).map((attr) => (
                    <span
                      key={attr.id}
                      className="rounded border border-slate-800 bg-[#0b0e14] px-2 py-0.5 text-[11px] text-slate-300"
                    >
                      <span className="text-slate-500">{attr.category}/</span>
                      {attr.name}:{" "}
                      <span className="font-mono text-indigo-300">{String(attr.value)}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div>
              <div className="text-[11px] font-medium text-slate-400">
                Goals &amp; Behavioural Tendencies
              </div>
              <div className="mt-1 text-xs text-slate-300 space-y-0.5">
                <div>
                  Communication:{" "}
                  <span className="text-slate-200">
                    {form.behaviour.communication_style || "Unspecified"}
                  </span>
                </div>
                <div>
                  Conflict:{" "}
                  <span className="text-slate-200">
                    {form.behaviour.conflict_response || "Unspecified"}
                  </span>
                </div>
                <div className="font-mono text-[11px] text-slate-400">
                  {totalGoalsCount} goals · {totalMemoryCount} memories ·{" "}
                  {form.relationships.length} relationships
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};

/* ---------- Sub-editors for Knowledge, Goals, Memory, Relationships ---------- */

const KnowledgeSectionEditor: React.FC<{
  knowledge: NPCCreatePayload["knowledge"];
  onChange: (knowledge: NPCCreatePayload["knowledge"]) => void;
}> = ({ knowledge, onChange }) => {
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-800/90 bg-[#101520] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">Known Facts</h3>
            <p className="text-[11px] text-slate-400">
              Verified facts the NPC knows (kept distinct from Psychology beliefs &amp; Suspicions).
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onChange({
                ...knowledge,
                known_facts: [
                  ...knowledge.known_facts,
                  {
                    id: crypto.randomUUID(),
                    content: "",
                    source: null,
                    certainty: 100,
                    acquired_at: null,
                  },
                ],
              })
            }
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#141b29] px-2.5 py-1 text-xs text-slate-200 hover:bg-[#1a2334]"
          >
            <Plus className="h-3.5 w-3.5" /> Add Fact
          </button>
        </div>

        {knowledge.known_facts.map((fact, idx) => (
          <div
            key={fact.id}
            className="grid gap-2 rounded-lg border border-slate-800 bg-[#0b0e14] p-3 sm:grid-cols-[1fr_180px_90px_auto]"
          >
            <input
              type="text"
              value={fact.content}
              placeholder="Fact statement..."
              onChange={(e) => {
                const next = [...knowledge.known_facts];
                next[idx] = { ...fact, content: e.target.value };
                onChange({ ...knowledge, known_facts: next });
              }}
              className="rounded border border-slate-800 bg-[#101520] px-2.5 py-1 text-xs text-slate-100 focus:border-indigo-500 focus:outline-none"
            />
            <input
              type="text"
              value={fact.source ?? ""}
              placeholder="Source"
              onChange={(e) => {
                const next = [...knowledge.known_facts];
                next[idx] = { ...fact, source: e.target.value || null };
                onChange({ ...knowledge, known_facts: next });
              }}
              className="rounded border border-slate-800 bg-[#101520] px-2.5 py-1 text-xs text-slate-300 focus:border-indigo-500 focus:outline-none"
            />
            <input
              type="number"
              min={0}
              max={100}
              value={fact.certainty}
              onChange={(e) => {
                const next = [...knowledge.known_facts];
                next[idx] = {
                  ...fact,
                  certainty: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                };
                onChange({ ...knowledge, known_facts: next });
              }}
              className="rounded border border-slate-800 bg-[#101520] px-2 py-1 font-mono text-xs text-indigo-300 focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...knowledge,
                  known_facts: knowledge.known_facts.filter((_, i) => i !== idx),
                })
              }
              className="rounded p-1.5 text-slate-400 hover:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Skills */}
      <div className="rounded-xl border border-slate-800/90 bg-[#101520] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-100">Skills</h3>
          <button
            type="button"
            onClick={() =>
              onChange({
                ...knowledge,
                skills: [
                  ...knowledge.skills,
                  { name: "", proficiency: 50, category: "", description: "" },
                ],
              })
            }
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#141b29] px-2.5 py-1 text-xs text-slate-200 hover:bg-[#1a2334]"
          >
            <Plus className="h-3.5 w-3.5" /> Add Skill
          </button>
        </div>

        {knowledge.skills.map((skill, idx) => (
          <div
            key={idx}
            className="grid gap-2 rounded-lg border border-slate-800 bg-[#0b0e14] p-3 sm:grid-cols-[1fr_140px_90px_auto]"
          >
            <input
              type="text"
              value={skill.name}
              placeholder="Skill name..."
              onChange={(e) => {
                const next = [...knowledge.skills];
                next[idx] = { ...skill, name: e.target.value };
                onChange({ ...knowledge, skills: next });
              }}
              className="rounded border border-slate-800 bg-[#101520] px-2.5 py-1 text-xs text-slate-100"
            />
            <input
              type="text"
              value={skill.category}
              placeholder="Category"
              onChange={(e) => {
                const next = [...knowledge.skills];
                next[idx] = { ...skill, category: e.target.value };
                onChange({ ...knowledge, skills: next });
              }}
              className="rounded border border-slate-800 bg-[#101520] px-2.5 py-1 text-xs text-slate-300"
            />
            <input
              type="number"
              min={0}
              max={100}
              value={skill.proficiency}
              onChange={(e) => {
                const next = [...knowledge.skills];
                next[idx] = {
                  ...skill,
                  proficiency: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                };
                onChange({ ...knowledge, skills: next });
              }}
              className="rounded border border-slate-800 bg-[#101520] px-2 py-1 font-mono text-xs text-indigo-300"
            />
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...knowledge,
                  skills: knowledge.skills.filter((_, i) => i !== idx),
                })
              }
              className="rounded p-1.5 text-slate-400 hover:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Suspicions & Unknown Information */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-800/90 bg-[#101520] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-100">Suspicions</h3>
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...knowledge,
                  suspicions: [
                    ...knowledge.suspicions,
                    {
                      id: crypto.randomUUID(),
                      subject: "",
                      hypothesis: "",
                      confidence: 50,
                      basis: null,
                    },
                  ],
                })
              }
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#141b29] px-2.5 py-1 text-xs text-slate-200"
            >
              <Plus className="h-3.5 w-3.5" /> Add Suspicion
            </button>
          </div>

          {knowledge.suspicions.map((sus, idx) => (
            <div
              key={sus.id}
              className="space-y-2 rounded-lg border border-slate-800 bg-[#0b0e14] p-3"
            >
              <div className="flex gap-2">
                <input
                  type="text"
                  value={sus.subject}
                  placeholder="Subject"
                  onChange={(e) => {
                    const next = [...knowledge.suspicions];
                    next[idx] = { ...sus, subject: e.target.value };
                    onChange({ ...knowledge, suspicions: next });
                  }}
                  className="flex-1 rounded border border-slate-800 bg-[#101520] px-2.5 py-1 text-xs text-slate-100"
                />
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={sus.confidence}
                  onChange={(e) => {
                    const next = [...knowledge.suspicions];
                    next[idx] = {
                      ...sus,
                      confidence: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                    };
                    onChange({ ...knowledge, suspicions: next });
                  }}
                  className="w-20 rounded border border-slate-800 bg-[#101520] px-2 py-1 font-mono text-xs text-indigo-300"
                />
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...knowledge,
                      suspicions: knowledge.suspicions.filter((_, i) => i !== idx),
                    })
                  }
                  className="rounded p-1 text-slate-400 hover:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <input
                type="text"
                value={sus.hypothesis}
                placeholder="Hypothesis..."
                onChange={(e) => {
                  const next = [...knowledge.suspicions];
                  next[idx] = { ...sus, hypothesis: e.target.value };
                  onChange({ ...knowledge, suspicions: next });
                }}
                className="w-full rounded border border-slate-800 bg-[#101520] px-2.5 py-1 text-xs text-slate-300"
              />
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-slate-800/90 bg-[#101520] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-100">Unknown Information</h3>
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...knowledge,
                  unknown_information: [
                    ...knowledge.unknown_information,
                    { id: crypto.randomUUID(), topic: "", description: "", relevance: 50 },
                  ],
                })
              }
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#141b29] px-2.5 py-1 text-xs text-slate-200"
            >
              <Plus className="h-3.5 w-3.5" /> Add Unknown
            </button>
          </div>

          {knowledge.unknown_information.map((unk, idx) => (
            <div
              key={unk.id}
              className="space-y-2 rounded-lg border border-slate-800 bg-[#0b0e14] p-3"
            >
              <div className="flex gap-2">
                <input
                  type="text"
                  value={unk.topic}
                  placeholder="Unknown topic..."
                  onChange={(e) => {
                    const next = [...knowledge.unknown_information];
                    next[idx] = { ...unk, topic: e.target.value };
                    onChange({ ...knowledge, unknown_information: next });
                  }}
                  className="flex-1 rounded border border-slate-800 bg-[#101520] px-2.5 py-1 text-xs text-slate-100"
                />
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={unk.relevance}
                  onChange={(e) => {
                    const next = [...knowledge.unknown_information];
                    next[idx] = {
                      ...unk,
                      relevance: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                    };
                    onChange({ ...knowledge, unknown_information: next });
                  }}
                  className="w-20 rounded border border-slate-800 bg-[#101520] px-2 py-1 font-mono text-xs text-indigo-300"
                />
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...knowledge,
                      unknown_information: knowledge.unknown_information.filter((_, i) => i !== idx),
                    })
                  }
                  className="rounded p-1 text-slate-400 hover:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <input
                type="text"
                value={unk.description}
                placeholder="Description of knowledge gap..."
                onChange={(e) => {
                  const next = [...knowledge.unknown_information];
                  next[idx] = { ...unk, description: e.target.value };
                  onChange({ ...knowledge, unknown_information: next });
                }}
                className="w-full rounded border border-slate-800 bg-[#101520] px-2.5 py-1 text-xs text-slate-300"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Secrets & Disclosure Rules */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-800/90 bg-[#101520] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-100">Secrets</h3>
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...knowledge,
                  secrets: [
                    ...knowledge.secrets,
                    { id: crypto.randomUUID(), content: "", sensitivity: 80, known_by: [] },
                  ],
                })
              }
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#141b29] px-2.5 py-1 text-xs text-slate-200"
            >
              <Plus className="h-3.5 w-3.5" /> Add Secret
            </button>
          </div>

          {knowledge.secrets.map((sec, idx) => (
            <div
              key={sec.id}
              className="flex items-center gap-2 rounded-lg border border-slate-800 bg-[#0b0e14] p-3"
            >
              <input
                type="text"
                value={sec.content}
                placeholder="Secret content..."
                onChange={(e) => {
                  const next = [...knowledge.secrets];
                  next[idx] = { ...sec, content: e.target.value };
                  onChange({ ...knowledge, secrets: next });
                }}
                className="flex-1 rounded border border-slate-800 bg-[#101520] px-2.5 py-1 text-xs text-slate-100"
              />
              <input
                type="number"
                min={0}
                max={100}
                value={sec.sensitivity}
                onChange={(e) => {
                  const next = [...knowledge.secrets];
                  next[idx] = {
                    ...sec,
                    sensitivity: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                  };
                  onChange({ ...knowledge, secrets: next });
                }}
                className="w-20 rounded border border-slate-800 bg-[#101520] px-2 py-1 font-mono text-xs text-indigo-300"
                title="Sensitivity (0-100)"
              />
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...knowledge,
                    secrets: knowledge.secrets.filter((_, i) => i !== idx),
                  })
                }
                className="rounded p-1 text-slate-400 hover:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-slate-800/90 bg-[#101520] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">Disclosure Rules</h3>
              <p className="text-[11px] text-slate-400">
                Willingness and conditions governing whether knowledge is shared.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...knowledge,
                  disclosure_rules: [
                    ...knowledge.disclosure_rules,
                    {
                      id: crypto.randomUUID(),
                      target_topic: "",
                      willingness: 25,
                      conditions: [],
                      allowed_recipients: [],
                      blocked_recipients: [],
                      notes: "",
                    },
                  ],
                })
              }
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#141b29] px-2.5 py-1 text-xs text-slate-200"
            >
              <Plus className="h-3.5 w-3.5" /> Add Rule
            </button>
          </div>

          {knowledge.disclosure_rules.map((rule, idx) => (
            <div
              key={rule.id}
              className="space-y-2 rounded-lg border border-slate-800 bg-[#0b0e14] p-3"
            >
              <div className="flex gap-2">
                <input
                  type="text"
                  value={rule.target_topic}
                  placeholder="Target topic or secret..."
                  onChange={(e) => {
                    const next = [...knowledge.disclosure_rules];
                    next[idx] = { ...rule, target_topic: e.target.value };
                    onChange({ ...knowledge, disclosure_rules: next });
                  }}
                  className="flex-1 rounded border border-slate-800 bg-[#101520] px-2.5 py-1 text-xs text-slate-100"
                />
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={rule.willingness}
                  onChange={(e) => {
                    const next = [...knowledge.disclosure_rules];
                    next[idx] = {
                      ...rule,
                      willingness: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                    };
                    onChange({ ...knowledge, disclosure_rules: next });
                  }}
                  className="w-20 rounded border border-slate-800 bg-[#101520] px-2 py-1 font-mono text-xs text-indigo-300"
                  title="Willingness (0-100)"
                />
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...knowledge,
                      disclosure_rules: knowledge.disclosure_rules.filter((_, i) => i !== idx),
                    })
                  }
                  className="rounded p-1 text-slate-400 hover:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <input
                type="text"
                value={rule.conditions.join(", ")}
                placeholder="Conditions (comma-separated, e.g., trust >= 70, in_private)"
                onChange={(e) => {
                  const next = [...knowledge.disclosure_rules];
                  next[idx] = {
                    ...rule,
                    conditions: e.target.value
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean),
                  };
                  onChange({ ...knowledge, disclosure_rules: next });
                }}
                className="w-full rounded border border-slate-800 bg-[#101520] px-2.5 py-1 text-xs text-slate-300"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

const GOAL_BUCKETS: Array<{
  key: keyof NPCCreatePayload["goals"];
  label: string;
}> = [
  { key: "long_term", label: "Long-Term Goals" },
  { key: "short_term", label: "Short-Term Goals" },
  { key: "active_goals", label: "Active Goals" },
  { key: "completed_goals", label: "Completed Goals" },
];

const GoalsSectionEditor: React.FC<{
  goals: NPCCreatePayload["goals"];
  onChange: (goals: NPCCreatePayload["goals"]) => void;
}> = ({ goals, onChange }) => {
  const addGoal = (bucket: keyof NPCCreatePayload["goals"]) => {
    const newGoal: GoalItem = {
      id: crypto.randomUUID(),
      title: "",
      description: "",
      priority: 50,
      progress: bucket === "completed_goals" ? 100 : 0,
      category: "",
    };
    onChange({ ...goals, [bucket]: [...goals[bucket], newGoal] });
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {GOAL_BUCKETS.map((bucket) => (
        <div
          key={bucket.key}
          className="rounded-xl border border-slate-800/90 bg-[#101520] p-4 space-y-3"
        >
          <div className="flex items-center justify-between border-b border-slate-800/80 pb-2.5">
            <h3 className="text-sm font-semibold text-slate-100">{bucket.label}</h3>
            <button
              type="button"
              onClick={() => addGoal(bucket.key)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#141b29] px-2.5 py-1 text-xs text-slate-200 hover:bg-[#1a2334]"
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          </div>

          {goals[bucket.key].length === 0 ? (
            <p className="text-xs text-slate-500">No entries in {bucket.label.toLowerCase()}.</p>
          ) : (
            goals[bucket.key].map((goal, idx) => (
              <div
                key={goal.id}
                className="space-y-2 rounded-lg border border-slate-800 bg-[#0b0e14] p-3"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={goal.title}
                    placeholder="Goal title..."
                    onChange={(e) => {
                      const next = [...goals[bucket.key]];
                      next[idx] = { ...goal, title: e.target.value };
                      onChange({ ...goals, [bucket.key]: next });
                    }}
                    className="flex-1 rounded border border-slate-800 bg-[#101520] px-2.5 py-1 text-xs text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onChange({
                        ...goals,
                        [bucket.key]: goals[bucket.key].filter((_, i) => i !== idx),
                      })
                    }
                    className="rounded p-1 text-slate-400 hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <input
                  type="text"
                  value={goal.description}
                  placeholder="Optional description..."
                  onChange={(e) => {
                    const next = [...goals[bucket.key]];
                    next[idx] = { ...goal, description: e.target.value };
                    onChange({ ...goals, [bucket.key]: next });
                  }}
                  className="w-full rounded border border-slate-800 bg-[#101520] px-2.5 py-1 text-xs text-slate-300"
                />

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-400">Priority (0-100)</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={goal.priority}
                      onChange={(e) => {
                        const next = [...goals[bucket.key]];
                        next[idx] = {
                          ...goal,
                          priority: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                        };
                        onChange({ ...goals, [bucket.key]: next });
                      }}
                      className="mt-0.5 w-full rounded border border-slate-800 bg-[#101520] px-2 py-1 font-mono text-xs text-indigo-300"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400">Progress %</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={goal.progress}
                      onChange={(e) => {
                        const next = [...goals[bucket.key]];
                        next[idx] = {
                          ...goal,
                          progress: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                        };
                        onChange({ ...goals, [bucket.key]: next });
                      }}
                      className="mt-0.5 w-full rounded border border-slate-800 bg-[#101520] px-2 py-1 font-mono text-xs text-emerald-300"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400">Category</label>
                    <input
                      type="text"
                      value={goal.category}
                      onChange={(e) => {
                        const next = [...goals[bucket.key]];
                        next[idx] = { ...goal, category: e.target.value };
                        onChange({ ...goals, [bucket.key]: next });
                      }}
                      className="mt-0.5 w-full rounded border border-slate-800 bg-[#101520] px-2 py-1 text-xs text-slate-300"
                    />
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      ))}
    </div>
  );
};

const MEMORY_BUCKETS: Array<{ key: MemoryBucket; label: string }> = [
  { key: "short_term", label: "Short-Term Memory" },
  { key: "long_term", label: "Long-Term Memory" },
  { key: "important_events", label: "Important Events" },
  { key: "learned_information", label: "Learned Information" },
];

const MemorySectionEditor: React.FC<{
  memory: NPCCreatePayload["memory"];
  onChange: (memory: NPCCreatePayload["memory"]) => void;
}> = ({ memory, onChange }) => {
  const addMemory = (bucket: MemoryBucket) => {
    const entry: MemoryEntry = {
      id: crypto.randomUUID(),
      summary: "",
      details: "",
      importance: 50,
      emotional_valence: 0,
      timestamp: new Date().toISOString(),
      involved_npc_ids: [],
      location: "",
      tags: [],
    };
    onChange({ ...memory, [bucket]: [...memory[bucket], entry] });
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {MEMORY_BUCKETS.map((bucket) => (
        <div
          key={bucket.key}
          className="rounded-xl border border-slate-800/90 bg-[#101520] p-4 space-y-3"
        >
          <div className="flex items-center justify-between border-b border-slate-800/80 pb-2.5">
            <h3 className="text-sm font-semibold text-slate-100">{bucket.label}</h3>
            <button
              type="button"
              onClick={() => addMemory(bucket.key)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#141b29] px-2.5 py-1 text-xs text-slate-200 hover:bg-[#1a2334]"
            >
              <Plus className="h-3.5 w-3.5" /> Add Memory
            </button>
          </div>

          {memory[bucket.key].length === 0 ? (
            <p className="text-xs text-slate-500">No entries recorded.</p>
          ) : (
            memory[bucket.key].map((mem, idx) => (
              <div
                key={mem.id}
                className="space-y-2 rounded-lg border border-slate-800 bg-[#0b0e14] p-3"
              >
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={mem.summary}
                    placeholder="Memory summary..."
                    onChange={(e) => {
                      const next = [...memory[bucket.key]];
                      next[idx] = { ...mem, summary: e.target.value };
                      onChange({ ...memory, [bucket.key]: next });
                    }}
                    className="flex-1 rounded border border-slate-800 bg-[#101520] px-2.5 py-1 text-xs text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onChange({
                        ...memory,
                        [bucket.key]: memory[bucket.key].filter((_, i) => i !== idx),
                      })
                    }
                    className="rounded p-1 text-slate-400 hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <input
                  type="text"
                  value={mem.details}
                  placeholder="Optional details..."
                  onChange={(e) => {
                    const next = [...memory[bucket.key]];
                    next[idx] = { ...mem, details: e.target.value };
                    onChange({ ...memory, [bucket.key]: next });
                  }}
                  className="w-full rounded border border-slate-800 bg-[#101520] px-2.5 py-1 text-xs text-slate-300"
                />

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-400">Importance (0-100)</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={mem.importance}
                      onChange={(e) => {
                        const next = [...memory[bucket.key]];
                        next[idx] = {
                          ...mem,
                          importance: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                        };
                        onChange({ ...memory, [bucket.key]: next });
                      }}
                      className="mt-0.5 w-full rounded border border-slate-800 bg-[#101520] px-2 py-1 font-mono text-xs text-indigo-300"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400">Valence (-100..100)</label>
                    <input
                      type="number"
                      min={-100}
                      max={100}
                      value={mem.emotional_valence}
                      onChange={(e) => {
                        const next = [...memory[bucket.key]];
                        next[idx] = {
                          ...mem,
                          emotional_valence: Math.min(
                            100,
                            Math.max(-100, Number(e.target.value) || 0)
                          ),
                        };
                        onChange({ ...memory, [bucket.key]: next });
                      }}
                      className="mt-0.5 w-full rounded border border-slate-800 bg-[#101520] px-2 py-1 font-mono text-xs text-slate-200"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400">Location</label>
                    <input
                      type="text"
                      value={mem.location}
                      onChange={(e) => {
                        const next = [...memory[bucket.key]];
                        next[idx] = { ...mem, location: e.target.value };
                        onChange({ ...memory, [bucket.key]: next });
                      }}
                      className="mt-0.5 w-full rounded border border-slate-800 bg-[#101520] px-2 py-1 text-xs text-slate-300"
                    />
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      ))}
    </div>
  );
};

const RelationshipsSectionEditor: React.FC<{
  relationships: Relationship[];
  availableNPCs: NPCCharacter[];
  onChange: (relationships: Relationship[]) => void;
}> = ({ relationships, availableNPCs, onChange }) => {
  const addRelationship = () => {
    const firstTarget = availableNPCs[0]?.identity.id ?? "";
    onChange([
      ...relationships,
      {
        id: crypto.randomUUID(),
        target_npc_id: firstTarget,
        relationship_type: "acquaintance",
        trust: 50,
        affection: 50,
        hostility: 0,
        loyalty: 50,
        shared_experiences: [],
        relevant_history: [],
      },
    ]);
  };

  return (
    <div className="rounded-xl border border-slate-800/90 bg-[#101520] p-5 space-y-4">
      <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">Inter-NPC Relationships</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Define directed relationships with existing NPCs or target IDs.
          </p>
        </div>
        <button
          type="button"
          onClick={addRelationship}
          className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
        >
          <Plus className="h-3.5 w-3.5" /> Add Relationship
        </button>
      </div>

      {relationships.length === 0 ? (
        <p className="text-xs text-slate-500">No relationships configured yet.</p>
      ) : (
        <div className="space-y-4">
          {relationships.map((rel, idx) => (
            <div
              key={rel.id}
              className="space-y-3 rounded-xl border border-slate-800 bg-[#0b0e14] p-4"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] text-slate-400">Target NPC *</label>
                  {availableNPCs.length > 0 ? (
                    <div className="mt-1 flex gap-2">
                      <select
                        value={
                          availableNPCs.some((n) => n.identity.id === rel.target_npc_id)
                            ? rel.target_npc_id
                            : "__custom__"
                        }
                        onChange={(e) => {
                          if (e.target.value !== "__custom__") {
                            const next = [...relationships];
                            next[idx] = { ...rel, target_npc_id: e.target.value };
                            onChange(next);
                          }
                        }}
                        className="w-1/2 rounded-md border border-slate-800 bg-[#101520] px-2.5 py-1.5 text-xs text-slate-200"
                      >
                        <option value="__custom__">Custom ID...</option>
                        {availableNPCs.map((npc) => (
                          <option key={npc.identity.id} value={npc.identity.id}>
                            {npc.identity.name} ({npc.identity.role})
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={rel.target_npc_id}
                        placeholder="Target NPC ID"
                        onChange={(e) => {
                          const next = [...relationships];
                          next[idx] = { ...rel, target_npc_id: e.target.value };
                          onChange(next);
                        }}
                        className="w-1/2 rounded-md border border-slate-800 bg-[#101520] px-2.5 py-1.5 font-mono text-xs text-slate-100"
                      />
                    </div>
                  ) : (
                    <input
                      type="text"
                      value={rel.target_npc_id}
                      placeholder="Target NPC ID"
                      onChange={(e) => {
                        const next = [...relationships];
                        next[idx] = { ...rel, target_npc_id: e.target.value };
                        onChange(next);
                      }}
                      className="mt-1 w-full rounded-md border border-slate-800 bg-[#101520] px-2.5 py-1.5 font-mono text-xs text-slate-100"
                    />
                  )}
                </div>

                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <label className="block text-[11px] text-slate-400">
                      Relationship Type *
                    </label>
                    <input
                      type="text"
                      value={rel.relationship_type}
                      placeholder="ally, rival, mentor, partner..."
                      onChange={(e) => {
                        const next = [...relationships];
                        next[idx] = { ...rel, relationship_type: e.target.value };
                        onChange(next);
                      }}
                      className="mt-1 w-full rounded-md border border-slate-800 bg-[#101520] px-2.5 py-1.5 text-xs text-slate-100"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => onChange(relationships.filter((_, i) => i !== idx))}
                    className="rounded-md border border-slate-800 bg-[#101520] p-2 text-slate-400 hover:text-rose-400"
                    title="Remove relationship"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-4">
                {(["trust", "affection", "hostility", "loyalty"] as const).map((metric) => (
                  <div key={metric}>
                    <label className="block text-[11px] capitalize text-slate-400">
                      {metric} ({rel[metric]})
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={rel[metric]}
                      onChange={(e) => {
                        const next = [...relationships];
                        next[idx] = { ...rel, [metric]: Number(e.target.value) };
                        onChange(next);
                      }}
                      className="studio-slider mt-1.5 w-full"
                    />
                  </div>
                ))}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <TagListInput
                  label="Shared Experiences"
                  items={rel.shared_experiences}
                  onChange={(shared_experiences) => {
                    const next = [...relationships];
                    next[idx] = { ...rel, shared_experiences };
                    onChange(next);
                  }}
                />
                <TagListInput
                  label="Relevant History"
                  items={rel.relevant_history}
                  onChange={(relevant_history) => {
                    const next = [...relationships];
                    next[idx] = { ...rel, relevant_history };
                    onChange(next);
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};


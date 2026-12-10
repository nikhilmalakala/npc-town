import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Activity,
  ArrowLeft,
  Edit3,
  MessageSquare,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from "lucide-react";
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { ConfirmModal } from "../../components/ConfirmModal";
import { CustomAttributeBuilder } from "../../components/CustomAttributeBuilder";
import { ErrorBanner, LoadingState } from "../../components/FeedbackStates";
import { RangeSliderField } from "../../components/RangeSliderField";
import { ActiveStatusBadge, EmotionBadge } from "../../components/StatusBadge";
import { TagListInput } from "../../components/TagListInput";
import { CORE_PERSONALITY_TRAIT_META } from "../../data/attributeCatalog";
import { useToast } from "../../hooks/useToast";
import { npcService } from "../../services/npcService";
import {
  BehaviourProfile,
  CustomAttribute,
  DynamicState,
  GoalItem,
  GoalsProfile,
  KnowledgeProfile,
  MemoryBucket,
  MemoryEntry,
  MemoryStore,
  NPCCharacter,
  PersonalityProfile,
  PsychologyProfile,
  Relationship,
} from "../../types/npc";
import { extractApiErrorMessage, formatTimestamp } from "../../utils/formatters";
import { npcToPayload } from "../../utils/npcDefaults";

type DetailTab =
  | "overview"
  | "personality"
  | "psychology"
  | "knowledge"
  | "behaviour"
  | "goals"
  | "dynamic_state"
  | "memory"
  | "relationships";

const TABS: Array<{ key: DetailTab; label: string }> = [
  { key: "overview", label: "1. Overview" },
  { key: "personality", label: "2. Personality" },
  { key: "psychology", label: "3. Psychology" },
  { key: "knowledge", label: "4. Knowledge" },
  { key: "behaviour", label: "5. Behaviour" },
  { key: "goals", label: "6. Goals" },
  { key: "dynamic_state", label: "7. Dynamic State" },
  { key: "memory", label: "8. Memory" },
  { key: "relationships", label: "9. Relationships" },
];

export const CharacterDetailsPage: React.FC = () => {
  const { npcId = "" } = useParams<{ npcId: string }>();
  const navigate = useNavigate();
  const toast = useToast();

  const [npc, setNpc] = useState<NPCCharacter | null>(null);
  const [memories, setMemories] = useState<MemoryStore | null>(null);
  const [relationships, setRelationships] = useState<Relationship[]>([]);
  const [allNPCs, setAllNPCs] = useState<NPCCharacter[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<DetailTab>("overview");
  const [saving, setSaving] = useState(false);

  // Inline editable section drafts
  const [editingSection, setEditingSection] = useState<DetailTab | null>(null);
  const [personalityDraft, setPersonalityDraft] = useState<PersonalityProfile | null>(null);
  const [customAttrDraft, setCustomAttrDraft] = useState<CustomAttribute[]>([]);
  const [psychologyDraft, setPsychologyDraft] = useState<PsychologyProfile | null>(null);
  const [knowledgeDraft, setKnowledgeDraft] = useState<KnowledgeProfile | null>(null);
  const [behaviourDraft, setBehaviourDraft] = useState<BehaviourProfile | null>(null);
  const [goalsDraft, setGoalsDraft] = useState<GoalsProfile | null>(null);
  const [stateDraft, setStateDraft] = useState<DynamicState | null>(null);

  // Memory quick-add state
  const [newMemBucket, setNewMemBucket] = useState<MemoryBucket>("short_term");
  const [newMemSummary, setNewMemSummary] = useState("");
  const [newMemDetails, setNewMemDetails] = useState("");
  const [newMemImportance, setNewMemImportance] = useState(50);

  // Relationship quick-add state
  const [newRelTarget, setNewRelTarget] = useState("");
  const [newRelType, setNewRelType] = useState("ally");
  const [newRelTrust, setNewRelTrust] = useState(50);

  // Delete confirmation
  const [confirmDeleteNpc, setConfirmDeleteNpc] = useState(false);
  const [deletingNpc, setDeletingNpc] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [npcData, memData, relData, listData] = await Promise.all([
        npcService.getNPC(npcId),
        npcService.getMemory(npcId),
        npcService.getRelationships(npcId),
        npcService.listNPCs({ limit: 500 }),
      ]);
      setNpc(npcData);
      setMemories(memData);
      setRelationships(relData);
      setAllNPCs(listData);

      setPersonalityDraft({
        ...npcData.personality,
        custom_traits: { ...npcData.personality.custom_traits },
        descriptive_labels: [...npcData.personality.descriptive_labels],
      });
      setCustomAttrDraft(
        npcData.custom_attributes.map((a) => ({ ...a, options: [...a.options] }))
      );
      setPsychologyDraft({ ...npcData.psychology });
      setKnowledgeDraft({ ...npcData.knowledge });
      setBehaviourDraft({ ...npcData.behaviour });
      setGoalsDraft({ ...npcData.goals });
      setStateDraft({ ...npcData.dynamic_state });
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [npcId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const radarData = useMemo(() => {
    if (!npc) return [];
    return CORE_PERSONALITY_TRAIT_META.map((meta) => ({
      trait: meta.label,
      value: npc.personality[meta.key],
    }));
  }, [npc]);

  const persistFullUpdate = async (
    mutate: (base: ReturnType<typeof npcToPayload>) => ReturnType<typeof npcToPayload>,
    successMsg: string
  ) => {
    if (!npc) return;
    setSaving(true);
    try {
      const payload = mutate(npcToPayload(npc));
      const updated = await npcService.updateNPC(npc.identity.id, payload);
      setNpc(updated);
      setEditingSection(null);
      toast.success("Saved", successMsg);
    } catch (err) {
      toast.error("Save failed", extractApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveDynamicState = async () => {
    if (!npc || !stateDraft) return;
    setSaving(true);
    try {
      const updatedState = await npcService.updateDynamicState(npc.identity.id, stateDraft);
      setNpc({ ...npc, dynamic_state: updatedState });
      setStateDraft(updatedState);
      toast.success("Dynamic state updated", "Runtime state saved via PATCH /state.");
    } catch (err) {
      toast.error("Failed to update dynamic state", extractApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleAppendMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!npc || !newMemSummary.trim()) return;
    setSaving(true);
    try {
      await npcService.appendMemory(npc.identity.id, {
        memory_type: newMemBucket,
        entry: {
          summary: newMemSummary.trim(),
          details: newMemDetails.trim(),
          importance: newMemImportance,
          emotional_valence: 0,
          involved_npc_ids: [],
          location: npc.dynamic_state.current_location || "",
          tags: [],
        },
      });
      setNewMemSummary("");
      setNewMemDetails("");
      const refreshed = await npcService.getMemory(npc.identity.id);
      setMemories(refreshed);
      toast.success("Memory stored");
    } catch (err) {
      toast.error("Failed to store memory", extractApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMemory = async (memId: string) => {
    if (!npc) return;
    try {
      await npcService.deleteMemory(npc.identity.id, memId);
      setMemories(await npcService.getMemory(npc.identity.id));
      toast.success("Memory deleted");
    } catch (err) {
      toast.error("Delete failed", extractApiErrorMessage(err));
    }
  };

  const handleAddRelationship = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!npc || !newRelTarget.trim() || !newRelType.trim()) return;
    setSaving(true);
    try {
      await npcService.addRelationship(npc.identity.id, {
        id: crypto.randomUUID(),
        target_npc_id: newRelTarget.trim(),
        relationship_type: newRelType.trim(),
        trust: newRelTrust,
        affection: 50,
        hostility: 0,
        loyalty: 50,
        shared_experiences: [],
        relevant_history: [],
      });
      setNewRelTarget("");
      setRelationships(await npcService.getRelationships(npc.identity.id));
      toast.success("Relationship added");
    } catch (err) {
      toast.error("Failed to add relationship", extractApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRelationship = async (relId: string) => {
    if (!npc) return;
    try {
      await npcService.deleteRelationship(npc.identity.id, relId);
      setRelationships(await npcService.getRelationships(npc.identity.id));
      toast.success("Relationship removed");
    } catch (err) {
      toast.error("Failed to remove relationship", extractApiErrorMessage(err));
    }
  };

  const handleDeleteNpc = async () => {
    if (!npc) return;
    setDeletingNpc(true);
    try {
      await npcService.deleteNPC(npc.identity.id);
      toast.success("Character deleted", `${npc.identity.name} removed.`);
      navigate("/npcs");
    } catch (err) {
      toast.error("Delete failed", extractApiErrorMessage(err));
    } finally {
      setDeletingNpc(false);
    }
  };

  if (loading) return <LoadingState message="Loading character profile..." />;
  if (error || !npc) {
    return (
      <ErrorBanner
        title="Unable to load character"
        message={error ?? "Character not found."}
        onRetry={() => void loadAll()}
      />
    );
  }

  const otherNPCs = allNPCs.filter((n) => n.identity.id !== npc.identity.id);

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800/90 bg-[#101520] p-4">
        <div className="flex items-start gap-3">
          <Link
            to="/npcs"
            className="mt-0.5 rounded-lg border border-slate-800 bg-[#0b0e14] p-2 text-slate-400 hover:text-slate-100"
            title="Back to NPC Characters"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-lg font-semibold text-slate-100">{npc.identity.name}</h2>
              <ActiveStatusBadge isActive={npc.metadata.is_active} />
              <EmotionBadge
                emotion={npc.dynamic_state.current_emotion}
                intensity={npc.dynamic_state.emotion_intensity}
              />
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span>{npc.identity.role}</span>
              <span>·</span>
              <span>{npc.identity.species}</span>
              <span>·</span>
              <span>Age {npc.identity.age}</span>
              {npc.identity.gender && (
                <>
                  <span>·</span>
                  <span>{npc.identity.gender}</span>
                </>
              )}
              <span>·</span>
              <span className="font-mono text-[11px] text-slate-500">{npc.identity.id}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to={`/chat/${encodeURIComponent(npc.identity.id)}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/20"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Chat with NPC
          </Link>
          <Link
            to={`/npcs/${encodeURIComponent(npc.identity.id)}/edit`}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-500"
          >
            <Edit3 className="h-3.5 w-3.5" />
            Edit Full Character
          </Link>
          <button
            type="button"
            onClick={() => setConfirmDeleteNpc(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </button>
        </div>
      </div>

      {/* 9-Tab Navigation */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-800/90 bg-[#101520] p-2">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => {
              setActiveTab(tab.key);
              setEditingSection(null);
            }}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              activeTab === tab.key
                ? "bg-indigo-600 text-white"
                : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-200"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 1. OVERVIEW TAB */}
      {activeTab === "overview" && (
        <div className="grid gap-5 lg:grid-cols-2">
          {/* Persistent Identity & Narrative */}
          <div className="rounded-xl border border-slate-800/90 bg-[#101520] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-2.5">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-wider text-indigo-400">
                  Persistent Character Attributes
                </span>
                <h3 className="text-sm font-semibold text-slate-100">Identity &amp; Narrative</h3>
              </div>
              <Link
                to={`/npcs/${encodeURIComponent(npc.identity.id)}/edit`}
                className="text-xs text-indigo-400 hover:text-indigo-300"
              >
                Edit Identity →
              </Link>
            </div>

            <div className="space-y-3 text-xs">
              {npc.identity.character_description && (
                <div>
                  <div className="text-slate-400">Character Description</div>
                  <p className="mt-0.5 text-slate-200 leading-relaxed">
                    {npc.identity.character_description}
                  </p>
                </div>
              )}
              <div>
                <div className="text-slate-400">Background</div>
                <p className="mt-0.5 text-slate-200 leading-relaxed">
                  {npc.identity.background || "—"}
                </p>
              </div>
              <div>
                <div className="text-slate-400">Backstory</div>
                <p className="mt-0.5 whitespace-pre-wrap text-slate-200 leading-relaxed">
                  {npc.identity.backstory || "—"}
                </p>
              </div>
              {npc.identity.childhood_upbringing && (
                <div>
                  <div className="text-slate-400">Childhood &amp; Upbringing</div>
                  <p className="mt-0.5 text-slate-200">{npc.identity.childhood_upbringing}</p>
                </div>
              )}
              {npc.identity.family_and_important_people && (
                <div>
                  <div className="text-slate-400">Family &amp; Important People</div>
                  <p className="mt-0.5 text-slate-200">
                    {npc.identity.family_and_important_people}
                  </p>
                </div>
              )}
              {npc.identity.past_experiences && (
                <div>
                  <div className="text-slate-400">Past Experiences</div>
                  <p className="mt-0.5 text-slate-200">{npc.identity.past_experiences}</p>
                </div>
              )}
              {npc.identity.important_life_events && (
                <div>
                  <div className="text-slate-400">Important Life Events</div>
                  <p className="mt-0.5 text-slate-200">{npc.identity.important_life_events}</p>
                </div>
              )}
              {npc.identity.ambitions_and_motivations && (
                <div>
                  <div className="text-slate-400">Ambitions &amp; Motivations</div>
                  <p className="mt-0.5 text-slate-200">{npc.identity.ambitions_and_motivations}</p>
                </div>
              )}
            </div>

            <div className="border-t border-slate-800/80 pt-3 text-[11px] text-slate-500 flex flex-wrap justify-between gap-2">
              <span>Created: {formatTimestamp(npc.metadata.created_at)}</span>
              <span>Updated: {formatTimestamp(npc.metadata.last_updated)}</span>
            </div>
          </div>

          {/* Dynamic Runtime State Snapshot (Explicitly Distinguished) */}
          <div className="rounded-xl border border-sky-500/20 bg-[#101520] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-2.5">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-wider text-sky-400">
                  Volatile Runtime State
                </span>
                <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                  <Activity className="h-4 w-4 text-sky-400" />
                  Dynamic State Snapshot
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab("dynamic_state")}
                className="text-xs text-sky-400 hover:text-sky-300"
              >
                Adjust State →
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg border border-slate-800 bg-[#0b0e14] p-3">
                <div className="text-slate-400">Emotion</div>
                <div className="mt-1 font-medium capitalize text-slate-100">
                  {npc.dynamic_state.current_emotion || "neutral"} (
                  {npc.dynamic_state.emotion_intensity})
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#0b0e14] p-3">
                <div className="text-slate-400">Mood</div>
                <div className="mt-1 font-medium text-slate-100">
                  {npc.dynamic_state.mood || "neutral"}
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#0b0e14] p-3">
                <div className="text-slate-400">Activity</div>
                <div className="mt-1 text-slate-200">
                  {npc.dynamic_state.current_activity || "Idle"}
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#0b0e14] p-3">
                <div className="text-slate-400">Location</div>
                <div className="mt-1 text-slate-200">
                  {npc.dynamic_state.current_location || "Unspecified"}
                </div>
              </div>
            </div>

            <div className="space-y-2.5 pt-1">
              {(
                [
                  ["Health", npc.dynamic_state.health, "bg-emerald-500"],
                  ["Energy", npc.dynamic_state.energy, "bg-sky-500"],
                  ["Stress", npc.dynamic_state.stress, "bg-amber-500"],
                  ["Emotion Intensity", npc.dynamic_state.emotion_intensity, "bg-indigo-500"],
                ] as const
              ).map(([label, val, colorClass]) => (
                <div key={label}>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">{label}</span>
                    <span className="font-mono text-slate-200">{val} / 100</span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-[#0b0e14]">
                    <div
                      className={`h-full rounded-full ${colorClass}`}
                      style={{ width: `${Math.min(100, Math.max(0, val))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 2. PERSONALITY TAB */}
      {activeTab === "personality" && personalityDraft && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800/90 bg-[#101520] px-5 py-3.5">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                Personality Traits &amp; Flexible Custom Attributes
              </h3>
              <p className="text-xs text-slate-400">
                Inspect visual trait radar or toggle edit mode to modify every trait and custom
                attribute.
              </p>
            </div>
            {editingSection === "personality" ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPersonalityDraft({ ...npc.personality });
                    setCustomAttrDraft(npc.custom_attributes.map((a) => ({ ...a })));
                    setEditingSection(null);
                  }}
                  className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    void persistFullUpdate(
                      (base) => ({
                        ...base,
                        personality: personalityDraft,
                        custom_attributes: customAttrDraft,
                      }),
                      "Personality and custom attributes updated."
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save Personality
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setEditingSection("personality")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-3 py-1.5 text-xs font-medium text-indigo-300 hover:bg-indigo-500/20"
              >
                <Edit3 className="h-3.5 w-3.5" />
                Edit Personality &amp; Attributes
              </button>
            )}
          </div>

          {editingSection === "personality" ? (
            <div className="space-y-5">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {CORE_PERSONALITY_TRAIT_META.map((meta) => (
                  <RangeSliderField
                    key={meta.key}
                    label={meta.label}
                    description={meta.description}
                    value={personalityDraft[meta.key]}
                    onChange={(val) =>
                      setPersonalityDraft({ ...personalityDraft, [meta.key]: val })
                    }
                    onReset={() => setPersonalityDraft({ ...personalityDraft, [meta.key]: 50 })}
                  />
                ))}
              </div>
              <div className="rounded-xl border border-slate-800/90 bg-[#101520] p-4">
                <TagListInput
                  label="Descriptive Labels"
                  items={personalityDraft.descriptive_labels}
                  onChange={(descriptive_labels) =>
                    setPersonalityDraft({ ...personalityDraft, descriptive_labels })
                  }
                />
              </div>
              <CustomAttributeBuilder
                attributes={customAttrDraft}
                onChange={setCustomAttrDraft}
              />
            </div>
          ) : (
            <div className="grid gap-5 lg:grid-cols-[380px_1fr]">
              <div className="rounded-xl border border-slate-800/90 bg-[#101520] p-4">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Trait Radar
                </h4>
                <div className="mt-2 h-80 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart data={radarData}>
                      <PolarGrid stroke="#1e283b" />
                      <PolarAngleAxis
                        dataKey="trait"
                        tick={{ fill: "#94a3b8", fontSize: 10 }}
                      />
                      <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0b0e14",
                          borderColor: "#1e283b",
                          borderRadius: "8px",
                          fontSize: "12px",
                        }}
                      />
                      <Radar
                        dataKey="value"
                        stroke="#6366f1"
                        fill="#6366f1"
                        fillOpacity={0.28}
                      />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>

                {npc.personality.descriptive_labels.length > 0 && (
                  <div className="mt-3 border-t border-slate-800 pt-3">
                    <div className="text-[11px] text-slate-400">Descriptive Labels</div>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {npc.personality.descriptive_labels.map((lbl) => (
                        <span
                          key={lbl}
                          className="rounded-md border border-slate-800 bg-[#0b0e14] px-2 py-0.5 text-xs text-slate-200"
                        >
                          {lbl}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-4">
                <div className="rounded-xl border border-slate-800/90 bg-[#101520] p-5">
                  <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    15 Core Personality Dimensions
                  </h4>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {CORE_PERSONALITY_TRAIT_META.map((meta) => {
                      const val = npc.personality[meta.key];
                      return (
                        <div key={meta.key} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="text-slate-200">{meta.label}</span>
                            <span className="font-mono text-indigo-300">{val}</span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-[#0b0e14]">
                            <div
                              className="h-full rounded-full bg-indigo-500"
                              style={{ width: `${val}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {npc.custom_attributes.length > 0 && (
                  <div className="rounded-xl border border-slate-800/90 bg-[#101520] p-5">
                    <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Flexible &amp; Custom Attributes ({npc.custom_attributes.length})
                    </h4>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {npc.custom_attributes.map((attr) => (
                        <div
                          key={attr.id}
                          className="rounded-lg border border-slate-800 bg-[#0b0e14] p-3 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-slate-100">{attr.name}</span>
                            <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                              {attr.category} · {attr.attribute_type}
                            </span>
                          </div>
                          {attr.description && (
                            <p className="mt-1 text-[11px] text-slate-400">{attr.description}</p>
                          )}
                          <div className="mt-2 font-mono text-indigo-300">
                            Value: {String(attr.value)}
                            {attr.attribute_type === "numeric" &&
                              attr.min_value !== null &&
                              attr.max_value !== null && (
                                <span className="ml-2 text-slate-500">
                                  [{attr.min_value}..{attr.max_value}]
                                </span>
                              )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3. PSYCHOLOGY TAB */}
      {activeTab === "psychology" && psychologyDraft && (
        <div className="rounded-xl border border-slate-800/90 bg-[#101520] p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
            <h3 className="text-sm font-semibold text-slate-100">Psychology Profile</h3>
            {editingSection === "psychology" ? (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPsychologyDraft({ ...npc.psychology });
                    setEditingSection(null);
                  }}
                  className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    void persistFullUpdate(
                      (base) => ({ ...base, psychology: psychologyDraft }),
                      "Psychology profile updated."
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white"
                >
                  <Save className="h-3.5 w-3.5" /> Save Psychology
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setEditingSection("psychology")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-3 py-1.5 text-xs font-medium text-indigo-300"
              >
                <Edit3 className="h-3.5 w-3.5" /> Edit Psychology
              </button>
            )}
          </div>

          {editingSection === "psychology" ? (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <TagListInput
                  label="Values"
                  items={psychologyDraft.values}
                  onChange={(values) => setPsychologyDraft({ ...psychologyDraft, values })}
                />
                <TagListInput
                  label="Beliefs"
                  items={psychologyDraft.beliefs}
                  onChange={(beliefs) => setPsychologyDraft({ ...psychologyDraft, beliefs })}
                />
                <TagListInput
                  label="Motivations"
                  items={psychologyDraft.motivations}
                  onChange={(motivations) =>
                    setPsychologyDraft({ ...psychologyDraft, motivations })
                  }
                />
                <TagListInput
                  label="Fears"
                  items={psychologyDraft.fears}
                  onChange={(fears) => setPsychologyDraft({ ...psychologyDraft, fears })}
                />
                <TagListInput
                  label="Strengths"
                  items={psychologyDraft.strengths}
                  onChange={(strengths) => setPsychologyDraft({ ...psychologyDraft, strengths })}
                />
                <TagListInput
                  label="Weaknesses"
                  items={psychologyDraft.weaknesses}
                  onChange={(weaknesses) =>
                    setPsychologyDraft({ ...psychologyDraft, weaknesses })
                  }
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs text-slate-300">Moral Alignment</label>
                  <input
                    type="text"
                    value={psychologyDraft.moral_alignment}
                    onChange={(e) =>
                      setPsychologyDraft({ ...psychologyDraft, moral_alignment: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-2 text-xs text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300">Decision Style</label>
                  <input
                    type="text"
                    value={psychologyDraft.decision_style}
                    onChange={(e) =>
                      setPsychologyDraft({ ...psychologyDraft, decision_style: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-2 text-xs text-slate-100"
                  />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <RangeSliderField
                  label="Risk Tolerance"
                  value={psychologyDraft.risk_tolerance}
                  onChange={(risk_tolerance) =>
                    setPsychologyDraft({ ...psychologyDraft, risk_tolerance })
                  }
                />
                <RangeSliderField
                  label="Emotional Control"
                  value={psychologyDraft.emotional_control}
                  onChange={(emotional_control) =>
                    setPsychologyDraft({ ...psychologyDraft, emotional_control })
                  }
                />
              </div>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 text-xs">
              {(
                [
                  ["Values", npc.psychology.values],
                  ["Beliefs", npc.psychology.beliefs],
                  ["Motivations", npc.psychology.motivations],
                  ["Fears", npc.psychology.fears],
                  ["Strengths", npc.psychology.strengths],
                  ["Weaknesses", npc.psychology.weaknesses],
                ] as const
              ).map(([title, list]) => (
                <div key={title} className="rounded-lg border border-slate-800 bg-[#0b0e14] p-3">
                  <div className="font-medium text-slate-300">{title}</div>
                  {list.length === 0 ? (
                    <p className="mt-1 text-slate-500">None specified</p>
                  ) : (
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-200">
                      {list.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
              <div className="rounded-lg border border-slate-800 bg-[#0b0e14] p-3">
                <div className="text-slate-400">Moral Alignment &amp; Decision Style</div>
                <div className="mt-1 text-slate-100">
                  {npc.psychology.moral_alignment || "Unspecified"} ·{" "}
                  {npc.psychology.decision_style || "Unspecified"}
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#0b0e14] p-3">
                <div className="text-slate-400">Tolerance &amp; Control</div>
                <div className="mt-1 font-mono text-indigo-300">
                  Risk Tolerance: {npc.psychology.risk_tolerance} · Emotional Control:{" "}
                  {npc.psychology.emotional_control}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 4. KNOWLEDGE TAB */}
      {activeTab === "knowledge" && knowledgeDraft && (
        <div className="rounded-xl border border-slate-800/90 bg-[#101520] p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">Knowledge &amp; Disclosure</h3>
              <p className="text-xs text-slate-400">
                Facts, skills, suspicions, unknowns, secrets, and disclosure policies are kept
                distinct.
              </p>
            </div>
            <Link
              to={`/npcs/${encodeURIComponent(npc.identity.id)}/edit`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-3 py-1.5 text-xs font-medium text-indigo-300"
            >
              <Edit3 className="h-3.5 w-3.5" /> Edit Knowledge in Studio
            </Link>
          </div>

          <div className="grid gap-4 lg:grid-cols-2 text-xs">
            <div className="rounded-lg border border-slate-800 bg-[#0b0e14] p-3.5">
              <div className="font-semibold text-slate-200">
                Known Facts ({npc.knowledge.known_facts.length})
              </div>
              {npc.knowledge.known_facts.length === 0 ? (
                <p className="mt-1 text-slate-500">None recorded.</p>
              ) : (
                <ul className="mt-2 space-y-1.5">
                  {npc.knowledge.known_facts.map((f) => (
                    <li key={f.id} className="text-slate-300">
                      • {f.content}{" "}
                      <span className="font-mono text-[10px] text-slate-500">
                        ({f.certainty}%{f.source ? `, ${f.source}` : ""})
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-lg border border-slate-800 bg-[#0b0e14] p-3.5">
              <div className="font-semibold text-slate-200">
                Skills ({npc.knowledge.skills.length})
              </div>
              {npc.knowledge.skills.length === 0 ? (
                <p className="mt-1 text-slate-500">None recorded.</p>
              ) : (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {npc.knowledge.skills.map((s, i) => (
                    <span
                      key={i}
                      className="rounded border border-slate-800 bg-[#101520] px-2 py-1 text-slate-200"
                    >
                      {s.name}{" "}
                      <span className="font-mono text-indigo-300">{s.proficiency}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-lg border border-slate-800 bg-[#0b0e14] p-3.5">
              <div className="font-semibold text-slate-200">
                Suspicions ({npc.knowledge.suspicions.length})
              </div>
              {npc.knowledge.suspicions.length === 0 ? (
                <p className="mt-1 text-slate-500">None recorded.</p>
              ) : (
                <ul className="mt-2 space-y-1.5">
                  {npc.knowledge.suspicions.map((s) => (
                    <li key={s.id} className="text-slate-300">
                      <span className="text-slate-400">[{s.subject}]</span> {s.hypothesis}{" "}
                      <span className="font-mono text-[10px] text-amber-300">
                        ({s.confidence}%)
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-lg border border-slate-800 bg-[#0b0e14] p-3.5">
              <div className="font-semibold text-slate-200">
                Unknown Information ({npc.knowledge.unknown_information.length})
              </div>
              {npc.knowledge.unknown_information.length === 0 ? (
                <p className="mt-1 text-slate-500">None recorded.</p>
              ) : (
                <ul className="mt-2 space-y-1.5">
                  {npc.knowledge.unknown_information.map((u) => (
                    <li key={u.id} className="text-slate-300">
                      <span className="font-medium text-slate-200">{u.topic}</span>
                      {u.description ? ` — ${u.description}` : ""}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-lg border border-slate-800 bg-[#0b0e14] p-3.5">
              <div className="font-semibold text-slate-200">
                Secrets ({npc.knowledge.secrets.length})
              </div>
              {npc.knowledge.secrets.length === 0 ? (
                <p className="mt-1 text-slate-500">None recorded.</p>
              ) : (
                <ul className="mt-2 space-y-1.5">
                  {npc.knowledge.secrets.map((sec) => (
                    <li key={sec.id} className="text-slate-300">
                      • {sec.content}{" "}
                      <span className="font-mono text-[10px] text-rose-300">
                        (sensitivity {sec.sensitivity})
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-lg border border-slate-800 bg-[#0b0e14] p-3.5">
              <div className="font-semibold text-slate-200">
                Disclosure Rules ({npc.knowledge.disclosure_rules.length})
              </div>
              {npc.knowledge.disclosure_rules.length === 0 ? (
                <p className="mt-1 text-slate-500">None configured.</p>
              ) : (
                <ul className="mt-2 space-y-1.5">
                  {npc.knowledge.disclosure_rules.map((rule) => (
                    <li key={rule.id} className="text-slate-300">
                      <span className="font-medium text-slate-200">{rule.target_topic}</span> —
                      willingness{" "}
                      <span className="font-mono text-indigo-300">{rule.willingness}%</span>
                      {rule.conditions.length > 0 && (
                        <span className="text-slate-400">
                          {" "}
                          [{rule.conditions.join(", ")}]
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 5. BEHAVIOUR TAB */}
      {activeTab === "behaviour" && behaviourDraft && (
        <div className="rounded-xl border border-slate-800/90 bg-[#101520] p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
            <h3 className="text-sm font-semibold text-slate-100">Behaviour Profile</h3>
            {editingSection === "behaviour" ? (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setBehaviourDraft({ ...npc.behaviour });
                    setEditingSection(null);
                  }}
                  className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    void persistFullUpdate(
                      (base) => ({ ...base, behaviour: behaviourDraft }),
                      "Behaviour profile updated."
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white"
                >
                  <Save className="h-3.5 w-3.5" /> Save Behaviour
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setEditingSection("behaviour")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-3 py-1.5 text-xs font-medium text-indigo-300"
              >
                <Edit3 className="h-3.5 w-3.5" /> Edit Behaviour
              </button>
            )}
          </div>

          {editingSection === "behaviour" ? (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs text-slate-300">Communication Style</label>
                  <input
                    type="text"
                    value={behaviourDraft.communication_style}
                    onChange={(e) =>
                      setBehaviourDraft({
                        ...behaviourDraft,
                        communication_style: e.target.value,
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-2 text-xs text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300">Conflict Response</label>
                  <input
                    type="text"
                    value={behaviourDraft.conflict_response}
                    onChange={(e) =>
                      setBehaviourDraft({ ...behaviourDraft, conflict_response: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-2 text-xs text-slate-100"
                  />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <RangeSliderField
                  label="Deception Tendency"
                  value={behaviourDraft.deception_tendency}
                  onChange={(deception_tendency) =>
                    setBehaviourDraft({ ...behaviourDraft, deception_tendency })
                  }
                />
                <RangeSliderField
                  label="Forgiveness Level"
                  value={behaviourDraft.forgiveness_level}
                  onChange={(forgiveness_level) =>
                    setBehaviourDraft({ ...behaviourDraft, forgiveness_level })
                  }
                />
                <RangeSliderField
                  label="Adaptability"
                  value={behaviourDraft.adaptability}
                  onChange={(adaptability) =>
                    setBehaviourDraft({ ...behaviourDraft, adaptability })
                  }
                />
              </div>
              <TagListInput
                label="Goal Priority"
                items={behaviourDraft.goal_priority}
                onChange={(goal_priority) =>
                  setBehaviourDraft({ ...behaviourDraft, goal_priority })
                }
              />
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 text-xs">
              <div className="rounded-lg border border-slate-800 bg-[#0b0e14] p-3">
                <div className="text-slate-400">Communication Style</div>
                <div className="mt-1 text-slate-100">
                  {npc.behaviour.communication_style || "Unspecified"}
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#0b0e14] p-3">
                <div className="text-slate-400">Conflict Response</div>
                <div className="mt-1 text-slate-100">
                  {npc.behaviour.conflict_response || "Unspecified"}
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#0b0e14] p-3 font-mono text-indigo-300">
                Deception: {npc.behaviour.deception_tendency} · Forgiveness:{" "}
                {npc.behaviour.forgiveness_level} · Adaptability: {npc.behaviour.adaptability}
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#0b0e14] p-3">
                <div className="text-slate-400">Goal Priority Order</div>
                <div className="mt-1 text-slate-200">
                  {npc.behaviour.goal_priority.length > 0
                    ? npc.behaviour.goal_priority.join(" → ")
                    : "None specified"}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 6. GOALS TAB */}
      {activeTab === "goals" && goalsDraft && (
        <div className="rounded-xl border border-slate-800/90 bg-[#101520] p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
            <h3 className="text-sm font-semibold text-slate-100">Goals</h3>
            <Link
              to={`/npcs/${encodeURIComponent(npc.identity.id)}/edit`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-3 py-1.5 text-xs font-medium text-indigo-300"
            >
              <Edit3 className="h-3.5 w-3.5" /> Edit Goals in Studio
            </Link>
          </div>

          <div className="grid gap-4 lg:grid-cols-2 text-xs">
            {(
              [
                ["Long-Term Goals", npc.goals.long_term],
                ["Short-Term Goals", npc.goals.short_term],
                ["Active Goals", npc.goals.active_goals],
                ["Completed Goals", npc.goals.completed_goals],
              ] as Array<[string, GoalItem[]]>
            ).map(([label, list]) => (
              <div key={label} className="rounded-lg border border-slate-800 bg-[#0b0e14] p-3.5">
                <div className="font-semibold text-slate-200">
                  {label} ({list.length})
                </div>
                {list.length === 0 ? (
                  <p className="mt-1 text-slate-500">None.</p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {list.map((g) => (
                      <li key={g.id} className="rounded border border-slate-800/80 bg-[#101520] p-2.5">
                        <div className="flex justify-between gap-2">
                          <span className="font-medium text-slate-100">{g.title}</span>
                          <span className="font-mono text-[11px] text-indigo-300">
                            P:{g.priority} · {g.progress}%
                          </span>
                        </div>
                        {g.description && (
                          <p className="mt-1 text-[11px] text-slate-400">{g.description}</p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 7. DYNAMIC STATE TAB (Direct PATCH /state) */}
      {activeTab === "dynamic_state" && stateDraft && (
        <div className="rounded-xl border border-sky-500/25 bg-[#101520] p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                Volatile Dynamic State (PATCH /npcs/{npc.identity.id}/state)
              </h3>
              <p className="text-xs text-slate-400">
                Updates runtime state without modifying persistent character traits.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setStateDraft({ ...npc.dynamic_state })}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveDynamicState()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-sky-500"
              >
                <Save className="h-3.5 w-3.5" /> Apply State Patch
              </button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs text-slate-300">Current Emotion</label>
              <input
                type="text"
                value={stateDraft.current_emotion}
                onChange={(e) =>
                  setStateDraft({ ...stateDraft, current_emotion: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-2 text-sm text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300">Mood</label>
              <input
                type="text"
                value={stateDraft.mood}
                onChange={(e) => setStateDraft({ ...stateDraft, mood: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-2 text-sm text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300">Current Activity</label>
              <input
                type="text"
                value={stateDraft.current_activity}
                onChange={(e) =>
                  setStateDraft({ ...stateDraft, current_activity: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-2 text-sm text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300">Current Location</label>
              <input
                type="text"
                value={stateDraft.current_location}
                onChange={(e) =>
                  setStateDraft({ ...stateDraft, current_location: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-2 text-sm text-slate-100"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <RangeSliderField
              label="Emotion Intensity"
              value={stateDraft.emotion_intensity}
              onChange={(emotion_intensity) =>
                setStateDraft({ ...stateDraft, emotion_intensity })
              }
            />
            <RangeSliderField
              label="Health"
              value={stateDraft.health}
              onChange={(health) => setStateDraft({ ...stateDraft, health })}
            />
            <RangeSliderField
              label="Energy"
              value={stateDraft.energy}
              onChange={(energy) => setStateDraft({ ...stateDraft, energy })}
            />
            <RangeSliderField
              label="Stress"
              value={stateDraft.stress}
              onChange={(stress) => setStateDraft({ ...stateDraft, stress })}
            />
          </div>
        </div>
      )}

      {/* 8. MEMORY TAB */}
      {activeTab === "memory" && memories && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => void handleAppendMemory(e)}
            className="rounded-xl border border-slate-800/90 bg-[#101520] p-4 space-y-3"
          >
            <h3 className="text-sm font-semibold text-slate-100">Record New Memory Entry</h3>
            <div className="grid gap-3 sm:grid-cols-[180px_1fr_110px]">
              <select
                value={newMemBucket}
                onChange={(e) => setNewMemBucket(e.target.value as MemoryBucket)}
                className="rounded-lg border border-slate-800 bg-[#0b0e14] px-2.5 py-1.5 text-xs text-slate-200"
              >
                <option value="short_term">short_term</option>
                <option value="long_term">long_term</option>
                <option value="important_events">important_events</option>
                <option value="learned_information">learned_information</option>
              </select>
              <input
                type="text"
                value={newMemSummary}
                onChange={(e) => setNewMemSummary(e.target.value)}
                placeholder="Memory summary..."
                className="rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-1.5 text-xs text-slate-100"
              />
              <input
                type="number"
                min={0}
                max={100}
                value={newMemImportance}
                onChange={(e) =>
                  setNewMemImportance(Math.min(100, Math.max(0, Number(e.target.value) || 0)))
                }
                title="Importance (0-100)"
                className="rounded-lg border border-slate-800 bg-[#0b0e14] px-2.5 py-1.5 font-mono text-xs text-indigo-300"
              />
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newMemDetails}
                onChange={(e) => setNewMemDetails(e.target.value)}
                placeholder="Optional details..."
                className="flex-1 rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-1.5 text-xs text-slate-200"
              />
              <button
                type="submit"
                disabled={saving || !newMemSummary.trim()}
                className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" /> Append Memory
              </button>
            </div>
          </form>

          <div className="grid gap-4 lg:grid-cols-2 text-xs">
            {(
              [
                ["Short-Term", memories.short_term],
                ["Long-Term", memories.long_term],
                ["Important Events", memories.important_events],
                ["Learned Information", memories.learned_information],
              ] as Array<[string, MemoryEntry[]]>
            ).map(([label, entries]) => (
              <div
                key={label}
                className="rounded-xl border border-slate-800/90 bg-[#101520] p-4 space-y-2.5"
              >
                <h4 className="font-semibold text-slate-200">
                  {label} ({entries.length})
                </h4>
                {entries.length === 0 ? (
                  <p className="text-slate-500">No memories in this bucket.</p>
                ) : (
                  entries.map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded-lg border border-slate-800 bg-[#0b0e14] p-3 space-y-1"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-medium text-slate-100">{entry.summary}</span>
                        <button
                          type="button"
                          onClick={() => void handleDeleteMemory(entry.id)}
                          className="text-slate-500 hover:text-rose-400"
                          title="Delete memory"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      {entry.details && <p className="text-slate-400">{entry.details}</p>}
                      <div className="flex flex-wrap gap-2 text-[10px] font-mono text-slate-500">
                        <span>Importance: {entry.importance}</span>
                        <span>Valence: {entry.emotional_valence}</span>
                        <span>{formatTimestamp(entry.timestamp)}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 9. RELATIONSHIPS TAB */}
      {activeTab === "relationships" && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => void handleAddRelationship(e)}
            className="rounded-xl border border-slate-800/90 bg-[#101520] p-4 space-y-3"
          >
            <h3 className="text-sm font-semibold text-slate-100">Add Relationship</h3>
            <div className="grid gap-3 sm:grid-cols-4">
              {otherNPCs.length > 0 ? (
                <select
                  value={newRelTarget}
                  onChange={(e) => setNewRelTarget(e.target.value)}
                  className="rounded-lg border border-slate-800 bg-[#0b0e14] px-2.5 py-1.5 text-xs text-slate-200"
                >
                  <option value="">Select Target NPC...</option>
                  {otherNPCs.map((other) => (
                    <option key={other.identity.id} value={other.identity.id}>
                      {other.identity.name} ({other.identity.id})
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={newRelTarget}
                  onChange={(e) => setNewRelTarget(e.target.value)}
                  placeholder="Target NPC ID"
                  className="rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-1.5 text-xs text-slate-100"
                />
              )}
              <input
                type="text"
                value={newRelType}
                onChange={(e) => setNewRelType(e.target.value)}
                placeholder="Type (ally, rival...)"
                className="rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-1.5 text-xs text-slate-100"
              />
              <input
                type="number"
                min={0}
                max={100}
                value={newRelTrust}
                onChange={(e) =>
                  setNewRelTrust(Math.min(100, Math.max(0, Number(e.target.value) || 0)))
                }
                placeholder="Trust (0-100)"
                className="rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-1.5 font-mono text-xs text-indigo-300"
              />
              <button
                type="submit"
                disabled={saving || !newRelTarget.trim()}
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </div>
          </form>

          {relationships.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-800 bg-[#101520] p-8 text-center text-xs text-slate-400">
              No relationships recorded for {npc.identity.name}.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {relationships.map((rel) => {
                const targetObj = allNPCs.find((n) => n.identity.id === rel.target_npc_id);
                return (
                  <div
                    key={rel.id}
                    className="rounded-xl border border-slate-800/90 bg-[#101520] p-4 space-y-3 text-xs"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="font-semibold text-slate-100">
                          {targetObj ? targetObj.identity.name : rel.target_npc_id}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Type: <span className="text-indigo-300">{rel.relationship_type}</span> ·
                          ID: <span className="font-mono">{rel.target_npc_id}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleDeleteRelationship(rel.id)}
                        className="rounded p-1 text-slate-400 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2 font-mono">
                      <div>Trust: {rel.trust}</div>
                      <div>Affection: {rel.affection}</div>
                      <div>Hostility: {rel.hostility}</div>
                      <div>Loyalty: {rel.loyalty}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <ConfirmModal
        open={confirmDeleteNpc}
        title="Delete NPC Character"
        description={`Permanently delete "${npc.identity.name}" (${npc.identity.id}) and all associated dynamic state, memories, and relationships?`}
        confirmLabel="Delete Permanently"
        loading={deletingNpc}
        onConfirm={() => void handleDeleteNpc()}
        onCancel={() => setConfirmDeleteNpc(false)}
      />
    </div>
  );
};


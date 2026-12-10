import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Edit3, Network, Plus, Save, Trash2 } from "lucide-react";
import { ConfirmModal } from "../../components/ConfirmModal";
import { EmptyState, ErrorBanner, LoadingState } from "../../components/FeedbackStates";
import { TagListInput } from "../../components/TagListInput";
import { useToast } from "../../hooks/useToast";
import { npcService } from "../../services/npcService";
import { NPCCharacter, Relationship } from "../../types/npc";
import { extractApiErrorMessage } from "../../utils/formatters";

export const RelationshipsPage: React.FC = () => {
  const [npcs, setNpcs] = useState<NPCCharacter[]>([]);
  const [selectedNpcId, setSelectedNpcId] = useState("");
  const [relationships, setRelationships] = useState<Relationship[]>([]);
  const [selectedRelId, setSelectedRelId] = useState<string>("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Add relationship draft
  const [newTarget, setNewTarget] = useState("");
  const [newType, setNewType] = useState("ally");
  const [newTrust, setNewTrust] = useState(50);

  // Edit active relationship draft
  const [editing, setEditing] = useState(false);
  const [editDraft, setEditDraft] = useState<Relationship | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Relationship | null>(null);

  const toast = useToast();

  const loadNPCs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await npcService.listNPCs({ limit: 500 });
      setNpcs(data);
      if (data.length > 0) {
        setSelectedNpcId((prev) =>
          prev && data.some((n) => n.identity.id === prev) ? prev : data[0].identity.id
        );
      }
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadRelationships = useCallback(async (npcId: string) => {
    if (!npcId) return;
    setError(null);
    try {
      const list = await npcService.getRelationships(npcId);
      setRelationships(list);
      setSelectedRelId((prev) => (list.some((r) => r.id === prev) ? prev : list[0]?.id ?? ""));
    } catch (err) {
      setError(extractApiErrorMessage(err));
    }
  }, []);

  useEffect(() => {
    void loadNPCs();
  }, [loadNPCs]);

  useEffect(() => {
    if (selectedNpcId) {
      setEditing(false);
      void loadRelationships(selectedNpcId);
    }
  }, [selectedNpcId, loadRelationships]);

  const selectedRel = useMemo(
    () => relationships.find((r) => r.id === selectedRelId) ?? null,
    [relationships, selectedRelId]
  );

  useEffect(() => {
    setEditDraft(
      selectedRel
        ? {
            ...selectedRel,
            shared_experiences: [...selectedRel.shared_experiences],
            relevant_history: [...selectedRel.relevant_history],
          }
        : null
    );
    setEditing(false);
  }, [selectedRel]);

  const npcLookup = useMemo(() => {
    const map = new Map<string, NPCCharacter>();
    for (const n of npcs) map.set(n.identity.id, n);
    return map;
  }, [npcs]);

  const otherNPCs = npcs.filter((n) => n.identity.id !== selectedNpcId);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedNpcId || !newTarget.trim() || !newType.trim()) return;
    setSaving(true);
    try {
      const created = await npcService.addRelationship(selectedNpcId, {
        id: crypto.randomUUID(),
        target_npc_id: newTarget.trim(),
        relationship_type: newType.trim(),
        trust: newTrust,
        affection: 50,
        hostility: 0,
        loyalty: 50,
        shared_experiences: [],
        relevant_history: [],
      });
      setNewTarget("");
      await loadRelationships(selectedNpcId);
      setSelectedRelId(created.id);
      toast.success("Relationship created");
    } catch (err) {
      toast.error("Failed to create relationship", extractApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!selectedNpcId || !editDraft) return;
    setSaving(true);
    try {
      await npcService.updateRelationship(selectedNpcId, editDraft.id, {
        relationship_type: editDraft.relationship_type,
        trust: editDraft.trust,
        affection: editDraft.affection,
        hostility: editDraft.hostility,
        loyalty: editDraft.loyalty,
        shared_experiences: editDraft.shared_experiences,
        relevant_history: editDraft.relevant_history,
      });
      await loadRelationships(selectedNpcId);
      setEditing(false);
      toast.success("Relationship updated");
    } catch (err) {
      toast.error("Update failed", extractApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!selectedNpcId || !deleteTarget) return;
    setSaving(true);
    try {
      await npcService.deleteRelationship(selectedNpcId, deleteTarget.id);
      setDeleteTarget(null);
      await loadRelationships(selectedNpcId);
      toast.success("Relationship deleted");
    } catch (err) {
      toast.error("Delete failed", extractApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState message="Loading relationship graph..." />;
  if (error) {
    return (
      <ErrorBanner
        title="Relationships error"
        message={error}
        onRetry={() => void (selectedNpcId ? loadRelationships(selectedNpcId) : loadNPCs())}
      />
    );
  }
  if (npcs.length === 0) {
    return (
      <EmptyState
        icon={<Network className="h-5 w-5" />}
        title="No NPC characters available"
        description="Create at least two NPCs to define and inspect inter-NPC relationships."
        action={
          <Link
            to="/create"
            className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white"
          >
            Create Character
          </Link>
        }
      />
    );
  }

  const sourceNpc = npcLookup.get(selectedNpcId);

  return (
    <div className="space-y-5">
      {/* NPC Selector + Quick Create */}
      <div className="grid gap-4 rounded-xl border border-slate-800/90 bg-[#101520] p-4 lg:grid-cols-[280px_1fr]">
        <div>
          <label className="block text-xs font-medium text-slate-300">Source NPC</label>
          <select
            value={selectedNpcId}
            onChange={(e) => setSelectedNpcId(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-1.5 text-xs text-slate-100"
          >
            {npcs.map((n) => (
              <option key={n.identity.id} value={n.identity.id}>
                {n.identity.name} ({n.identity.role})
              </option>
            ))}
          </select>
        </div>

        <form onSubmit={(e) => void handleAdd(e)} className="grid gap-2 sm:grid-cols-4 sm:items-end">
          <div>
            <label className="block text-[11px] text-slate-400">Connect To NPC</label>
            {otherNPCs.length > 0 ? (
              <select
                value={newTarget}
                onChange={(e) => setNewTarget(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-2.5 py-1.5 text-xs text-slate-200"
              >
                <option value="">Select NPC...</option>
                {otherNPCs.map((other) => (
                  <option key={other.identity.id} value={other.identity.id}>
                    {other.identity.name} ({other.identity.role})
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={newTarget}
                onChange={(e) => setNewTarget(e.target.value)}
                placeholder="Target NPC ID"
                className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-2.5 py-1.5 text-xs text-slate-100"
              />
            )}
          </div>
          <div>
            <label className="block text-[11px] text-slate-400">Relationship Type</label>
            <input
              type="text"
              value={newType}
              onChange={(e) => setNewType(e.target.value)}
              placeholder="ally, rival, mentor..."
              className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-2.5 py-1.5 text-xs text-slate-100"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400">Initial Trust (0-100)</label>
            <input
              type="number"
              min={0}
              max={100}
              value={newTrust}
              onChange={(e) =>
                setNewTrust(Math.min(100, Math.max(0, Number(e.target.value) || 0)))
              }
              className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-2.5 py-1.5 font-mono text-xs text-indigo-300"
            />
          </div>
          <button
            type="submit"
            disabled={saving || !newTarget.trim()}
            className="inline-flex items-center justify-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" /> Add Link
          </button>
        </form>
      </div>

      {relationships.length === 0 ? (
        <EmptyState
          icon={<Network className="h-5 w-5" />}
          title="No relationships recorded"
          description={`${sourceNpc?.identity.name ?? selectedNpcId} has no directed relationships yet.`}
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
          {/* Relationship List */}
          <div className="space-y-2.5">
            {relationships.map((rel) => {
              const target = npcLookup.get(rel.target_npc_id);
              const isSelected = rel.id === selectedRelId;
              return (
                <button
                  key={rel.id}
                  type="button"
                  onClick={() => setSelectedRelId(rel.id)}
                  className={`w-full rounded-xl border p-3.5 text-left transition ${
                    isSelected
                      ? "border-indigo-500/50 bg-[#141b29]"
                      : "border-slate-800/90 bg-[#101520] hover:border-slate-700"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-slate-100">
                      <span>{sourceNpc?.identity.name ?? selectedNpcId}</span>
                      <ArrowRight className="h-3 w-3 text-slate-500" />
                      <span>{target ? target.identity.name : rel.target_npc_id}</span>
                    </div>
                    <span className="rounded bg-indigo-500/15 px-2 py-0.5 text-[10px] font-medium text-indigo-300">
                      {rel.relationship_type}
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-4 gap-1 font-mono text-[10px] text-slate-400">
                    <span>T:{rel.trust}</span>
                    <span>A:{rel.affection}</span>
                    <span>H:{rel.hostility}</span>
                    <span>L:{rel.loyalty}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Relationship Detail View + Editor */}
          {selectedRel && editDraft && (
            <div className="rounded-xl border border-slate-800/90 bg-[#101520] p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">
                    {sourceNpc?.identity.name ?? selectedNpcId} →{" "}
                    {npcLookup.get(selectedRel.target_npc_id)?.identity.name ??
                      selectedRel.target_npc_id}
                  </h3>
                  <p className="font-mono text-[11px] text-slate-500">
                    Relationship ID: {selectedRel.id}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {editing ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setEditDraft({ ...selectedRel });
                          setEditing(false);
                        }}
                        className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleSaveEdit()}
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white"
                      >
                        <Save className="h-3.5 w-3.5" /> Save
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setEditing(true)}
                        className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-3 py-1.5 text-xs text-indigo-300"
                      >
                        <Edit3 className="h-3.5 w-3.5" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(selectedRel)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </button>
                    </>
                  )}
                </div>
              </div>

              {editing ? (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs text-slate-300">Relationship Type</label>
                    <input
                      type="text"
                      value={editDraft.relationship_type}
                      onChange={(e) =>
                        setEditDraft({ ...editDraft, relationship_type: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-1.5 text-xs text-slate-100"
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {(["trust", "affection", "hostility", "loyalty"] as const).map((metric) => (
                      <div key={metric} className="rounded-lg border border-slate-800 bg-[#0b0e14] p-3">
                        <div className="flex justify-between text-xs capitalize">
                          <span className="text-slate-300">{metric}</span>
                          <span className="font-mono text-indigo-300">{editDraft[metric]}</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={editDraft[metric]}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, [metric]: Number(e.target.value) })
                          }
                          className="studio-slider mt-2 w-full"
                        />
                      </div>
                    ))}
                  </div>
                  <TagListInput
                    label="Shared Experiences"
                    items={editDraft.shared_experiences}
                    onChange={(shared_experiences) =>
                      setEditDraft({ ...editDraft, shared_experiences })
                    }
                  />
                  <TagListInput
                    label="Relevant History"
                    items={editDraft.relevant_history}
                    onChange={(relevant_history) =>
                      setEditDraft({ ...editDraft, relevant_history })
                    }
                  />
                </div>
              ) : (
                <div className="space-y-4 text-xs">
                  <div className="grid gap-3 sm:grid-cols-2">
                    {(
                      [
                        ["Trust", selectedRel.trust, "bg-emerald-500"],
                        ["Affection", selectedRel.affection, "bg-sky-500"],
                        ["Hostility", selectedRel.hostility, "bg-rose-500"],
                        ["Loyalty", selectedRel.loyalty, "bg-indigo-500"],
                      ] as const
                    ).map(([label, val, color]) => (
                      <div key={label} className="rounded-lg border border-slate-800 bg-[#0b0e14] p-3">
                        <div className="flex justify-between">
                          <span className="text-slate-400">{label}</span>
                          <span className="font-mono text-slate-200">{val} / 100</span>
                        </div>
                        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#101520]">
                          <div
                            className={`h-full rounded-full ${color}`}
                            style={{ width: `${val}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="rounded-lg border border-slate-800 bg-[#0b0e14] p-3.5">
                      <div className="font-medium text-slate-300">Shared Experiences</div>
                      {selectedRel.shared_experiences.length === 0 ? (
                        <p className="mt-1 text-slate-500">None recorded.</p>
                      ) : (
                        <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-200">
                          {selectedRel.shared_experiences.map((exp, i) => (
                            <li key={i}>{exp}</li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="rounded-lg border border-slate-800 bg-[#0b0e14] p-3.5">
                      <div className="font-medium text-slate-300">Relevant History</div>
                      {selectedRel.relevant_history.length === 0 ? (
                        <p className="mt-1 text-slate-500">None recorded.</p>
                      ) : (
                        <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-200">
                          {selectedRel.relevant_history.map((h, i) => (
                            <li key={i}>{h}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Relationship"
        description={`Delete relationship "${deleteTarget?.relationship_type}" with "${deleteTarget?.target_npc_id}"?`}
        confirmLabel="Delete Relationship"
        loading={saving}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};


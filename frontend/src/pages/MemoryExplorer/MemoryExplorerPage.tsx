import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { BrainCircuit, Clock, Edit3, MapPin, Plus, Save, Trash2, X } from "lucide-react";
import { ConfirmModal } from "../../components/ConfirmModal";
import { EmptyState, ErrorBanner, LoadingState } from "../../components/FeedbackStates";
import { useToast } from "../../hooks/useToast";
import { npcService } from "../../services/npcService";
import { MemoryBucket, MemoryEntry, MemoryStore, NPCCharacter } from "../../types/npc";
import { extractApiErrorMessage, formatTimestamp } from "../../utils/formatters";

const BUCKET_META: Array<{ key: MemoryBucket; label: string; accent: string }> = [
  { key: "short_term", label: "Short-Term Memory", accent: "text-sky-300 border-sky-500/30" },
  { key: "long_term", label: "Long-Term Memory", accent: "text-indigo-300 border-indigo-500/30" },
  {
    key: "important_events",
    label: "Important Events",
    accent: "text-amber-300 border-amber-500/30",
  },
  {
    key: "learned_information",
    label: "Learned Information",
    accent: "text-emerald-300 border-emerald-500/30",
  },
];

export const MemoryExplorerPage: React.FC = () => {
  const [npcs, setNpcs] = useState<NPCCharacter[]>([]);
  const [selectedNpcId, setSelectedNpcId] = useState<string>("");
  const [memories, setMemories] = useState<MemoryStore | null>(null);
  const [bucketFilter, setBucketFilter] = useState<MemoryBucket | "all">("all");

  const [loadingNPCs, setLoadingNPCs] = useState(true);
  const [loadingMemories, setLoadingMemories] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Add new memory form
  const [newBucket, setNewBucket] = useState<MemoryBucket>("short_term");
  const [newSummary, setNewSummary] = useState("");
  const [newDetails, setNewDetails] = useState("");
  const [newLocation, setNewLocation] = useState("");
  const [newImportance, setNewImportance] = useState(50);
  const [newValence, setNewValence] = useState(0);
  const [newTags, setNewTags] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Edit memory state
  const [editingEntry, setEditingEntry] = useState<{
    bucket: MemoryBucket;
    entry: MemoryEntry;
  } | null>(null);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<MemoryEntry | null>(null);

  const toast = useToast();

  const loadNPCs = useCallback(async () => {
    setLoadingNPCs(true);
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
      setLoadingNPCs(false);
    }
  }, []);

  const loadMemories = useCallback(async (npcId: string) => {
    if (!npcId) return;
    setLoadingMemories(true);
    setError(null);
    try {
      const data = await npcService.getMemory(npcId);
      setMemories(data);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setLoadingMemories(false);
    }
  }, []);

  useEffect(() => {
    void loadNPCs();
  }, [loadNPCs]);

  useEffect(() => {
    if (selectedNpcId) {
      void loadMemories(selectedNpcId);
    }
  }, [selectedNpcId, loadMemories]);

  const timelineItems = useMemo(() => {
    if (!memories) return [];
    const items: Array<{ bucket: MemoryBucket; label: string; accent: string; entry: MemoryEntry }> =
      [];
    for (const meta of BUCKET_META) {
      if (bucketFilter !== "all" && bucketFilter !== meta.key) continue;
      for (const entry of memories[meta.key]) {
        items.push({ bucket: meta.key, label: meta.label, accent: meta.accent, entry });
      }
    }
    return items.sort(
      (a, b) => new Date(b.entry.timestamp).getTime() - new Date(a.entry.timestamp).getTime()
    );
  }, [memories, bucketFilter]);

  const handleAddMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedNpcId || !newSummary.trim()) return;
    setSubmitting(true);
    try {
      await npcService.appendMemory(selectedNpcId, {
        memory_type: newBucket,
        entry: {
          summary: newSummary.trim(),
          details: newDetails.trim(),
          importance: newImportance,
          emotional_valence: newValence,
          involved_npc_ids: [],
          location: newLocation.trim(),
          tags: newTags
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean),
        },
      });
      setNewSummary("");
      setNewDetails("");
      setNewLocation("");
      setNewTags("");
      await loadMemories(selectedNpcId);
      toast.success("Memory stored");
    } catch (err) {
      toast.error("Failed to store memory", extractApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!selectedNpcId || !editingEntry) return;
    setSubmitting(true);
    try {
      await npcService.updateMemory(selectedNpcId, editingEntry.entry.id, {
        memory_type: editingEntry.bucket,
        summary: editingEntry.entry.summary,
        details: editingEntry.entry.details,
        importance: editingEntry.entry.importance,
        emotional_valence: editingEntry.entry.emotional_valence,
        location: editingEntry.entry.location,
        tags: editingEntry.entry.tags,
      });
      setEditingEntry(null);
      await loadMemories(selectedNpcId);
      toast.success("Memory updated");
    } catch (err) {
      toast.error("Failed to update memory", extractApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!selectedNpcId || !deleteTarget) return;
    setSubmitting(true);
    try {
      await npcService.deleteMemory(selectedNpcId, deleteTarget.id);
      setDeleteTarget(null);
      await loadMemories(selectedNpcId);
      toast.success("Memory deleted");
    } catch (err) {
      toast.error("Failed to delete memory", extractApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingNPCs) return <LoadingState message="Loading characters for Memory Explorer..." />;
  if (error) {
    return (
      <ErrorBanner
        title="Memory Explorer error"
        message={error}
        onRetry={() => void (selectedNpcId ? loadMemories(selectedNpcId) : loadNPCs())}
      />
    );
  }
  if (npcs.length === 0) {
    return (
      <EmptyState
        icon={<BrainCircuit className="h-5 w-5" />}
        title="No NPC characters available"
        description="Create an NPC character first to inspect or record its short-term, long-term, event, and learned memories."
        action={
          <Link
            to="/create"
            className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-500"
          >
            Create Character
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Selector & Bucket Filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-800/90 bg-[#101520] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <label className="text-xs font-medium text-slate-300">Inspect NPC:</label>
          <select
            value={selectedNpcId}
            onChange={(e) => setSelectedNpcId(e.target.value)}
            className="rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-1.5 text-xs text-slate-100 focus:border-indigo-500 focus:outline-none"
          >
            {npcs.map((npc) => (
              <option key={npc.identity.id} value={npc.identity.id}>
                {npc.identity.name} ({npc.identity.role})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setBucketFilter("all")}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
              bucketFilter === "all"
                ? "bg-indigo-600 text-white"
                : "border border-slate-800 bg-[#0b0e14] text-slate-400 hover:text-slate-200"
            }`}
          >
            All Buckets
          </button>
          {BUCKET_META.map((b) => (
            <button
              key={b.key}
              type="button"
              onClick={() => setBucketFilter(b.key)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                bucketFilter === b.key
                  ? "bg-indigo-600 text-white"
                  : "border border-slate-800 bg-[#0b0e14] text-slate-400 hover:text-slate-200"
              }`}
            >
              {b.label} ({memories ? memories[b.key].length : 0})
            </button>
          ))}
        </div>
      </div>

      {/* Add Memory Form */}
      <form
        onSubmit={(e) => void handleAddMemory(e)}
        className="rounded-xl border border-slate-800/90 bg-[#101520] p-4 space-y-3"
      >
        <div className="text-xs font-semibold text-slate-200">Store Memory Entry</div>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <select
            value={newBucket}
            onChange={(e) => setNewBucket(e.target.value as MemoryBucket)}
            className="rounded-lg border border-slate-800 bg-[#0b0e14] px-2.5 py-1.5 text-xs text-slate-200"
          >
            {BUCKET_META.map((b) => (
              <option key={b.key} value={b.key}>
                {b.label}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={newSummary}
            onChange={(e) => setNewSummary(e.target.value)}
            placeholder="Summary (required)..."
            className="rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-1.5 text-xs text-slate-100 lg:col-span-2"
          />
          <input
            type="text"
            value={newLocation}
            onChange={(e) => setNewLocation(e.target.value)}
            placeholder="Location..."
            className="rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-1.5 text-xs text-slate-200"
          />
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-[1fr_110px_110px_180px_auto]">
          <input
            type="text"
            value={newDetails}
            onChange={(e) => setNewDetails(e.target.value)}
            placeholder="Details..."
            className="rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-1.5 text-xs text-slate-200"
          />
          <input
            type="number"
            min={0}
            max={100}
            value={newImportance}
            onChange={(e) =>
              setNewImportance(Math.min(100, Math.max(0, Number(e.target.value) || 0)))
            }
            title="Importance (0-100)"
            className="rounded-lg border border-slate-800 bg-[#0b0e14] px-2.5 py-1.5 font-mono text-xs text-indigo-300"
          />
          <input
            type="number"
            min={-100}
            max={100}
            value={newValence}
            onChange={(e) =>
              setNewValence(Math.min(100, Math.max(-100, Number(e.target.value) || 0)))
            }
            title="Emotional Valence (-100 to 100)"
            className="rounded-lg border border-slate-800 bg-[#0b0e14] px-2.5 py-1.5 font-mono text-xs text-slate-200"
          />
          <input
            type="text"
            value={newTags}
            onChange={(e) => setNewTags(e.target.value)}
            placeholder="Tags (comma-separated)"
            className="rounded-lg border border-slate-800 bg-[#0b0e14] px-2.5 py-1.5 text-xs text-slate-200"
          />
          <button
            type="submit"
            disabled={submitting || !newSummary.trim()}
            className="inline-flex items-center justify-center gap-1 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" /> Add
          </button>
        </div>
      </form>

      {/* Timeline */}
      {loadingMemories ? (
        <LoadingState message="Loading character memories..." />
      ) : timelineItems.length === 0 ? (
        <EmptyState
          icon={<BrainCircuit className="h-5 w-5" />}
          title="No memories recorded"
          description="This NPC currently has no stored entries in the selected memory bucket(s)."
        />
      ) : (
        <div className="space-y-3">
          {timelineItems.map(({ bucket, label, accent, entry }) => {
            const isEditing = editingEntry?.entry.id === entry.id;
            return (
              <div
                key={entry.id}
                className="rounded-xl border border-slate-800/90 bg-[#101520] p-4 space-y-2.5"
              >
                {isEditing && editingEntry ? (
                  <div className="space-y-2.5 text-xs">
                    <div className="flex gap-2">
                      <select
                        value={editingEntry.bucket}
                        onChange={(e) =>
                          setEditingEntry({
                            ...editingEntry,
                            bucket: e.target.value as MemoryBucket,
                          })
                        }
                        className="rounded border border-slate-800 bg-[#0b0e14] px-2 py-1 text-slate-200"
                      >
                        {BUCKET_META.map((b) => (
                          <option key={b.key} value={b.key}>
                            {b.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={editingEntry.entry.summary}
                        onChange={(e) =>
                          setEditingEntry({
                            ...editingEntry,
                            entry: { ...editingEntry.entry, summary: e.target.value },
                          })
                        }
                        className="flex-1 rounded border border-slate-800 bg-[#0b0e14] px-2.5 py-1 text-slate-100"
                      />
                    </div>
                    <input
                      type="text"
                      value={editingEntry.entry.details}
                      onChange={(e) =>
                        setEditingEntry({
                          ...editingEntry,
                          entry: { ...editingEntry.entry, details: e.target.value },
                        })
                      }
                      placeholder="Details"
                      className="w-full rounded border border-slate-800 bg-[#0b0e14] px-2.5 py-1 text-slate-200"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingEntry(null)}
                        className="inline-flex items-center gap-1 rounded border border-slate-700 px-2.5 py-1 text-slate-300"
                      >
                        <X className="h-3 w-3" /> Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSaveEdit()}
                        className="inline-flex items-center gap-1 rounded bg-indigo-600 px-3 py-1 text-white"
                      >
                        <Save className="h-3 w-3" /> Save
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-md border bg-[#0b0e14] px-2 py-0.5 text-[11px] font-medium ${accent}`}
                        >
                          {label}
                        </span>
                        <h4 className="text-sm font-medium text-slate-100">{entry.summary}</h4>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingEntry({ bucket, entry: { ...entry } })}
                          className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-indigo-300"
                          title="Edit memory"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(entry)}
                          className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-rose-400"
                          title="Delete memory"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {entry.details && (
                      <p className="text-xs leading-relaxed text-slate-300">{entry.details}</p>
                    )}

                    <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-slate-400">
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Clock className="h-3 w-3" />
                        {formatTimestamp(entry.timestamp)}
                      </span>
                      {entry.location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          {entry.location}
                        </span>
                      )}
                      <span className="font-mono text-indigo-300">
                        Importance: {entry.importance}
                      </span>
                      <span className="font-mono">Valence: {entry.emotional_valence}</span>
                      {entry.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded border border-slate-800 bg-[#0b0e14] px-1.5 py-0.5 text-[10px]"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Memory Entry"
        description={`Remove memory "${deleteTarget?.summary}"?`}
        confirmLabel="Delete Memory"
        loading={submitting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};


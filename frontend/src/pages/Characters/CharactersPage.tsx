import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpDown,
  Edit3,
  Eye,
  LayoutGrid,
  List,
  PlusSquare,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import { ConfirmModal } from "../../components/ConfirmModal";
import { EmptyState, ErrorBanner, LoadingState } from "../../components/FeedbackStates";
import { ActiveStatusBadge, EmotionBadge } from "../../components/StatusBadge";
import { useToast } from "../../hooks/useToast";
import { npcService } from "../../services/npcService";
import { NPCCharacter } from "../../types/npc";
import {
  extractApiErrorMessage,
  formatRelativeTime,
  getTopPersonalityTraits,
} from "../../utils/formatters";

type SortBy = "name_asc" | "name_desc" | "created_desc" | "created_asc";

export const CharactersPage: React.FC = () => {
  const [npcs, setNpcs] = useState<NPCCharacter[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [speciesFilter, setSpeciesFilter] = useState("all");
  const [sortBy, setSortBy] = useState<SortBy>("created_desc");
  const [viewMode, setViewMode] = useState<"table" | "cards">("table");

  const [deleteTarget, setDeleteTarget] = useState<NPCCharacter | null>(null);
  const [deleting, setDeleting] = useState(false);

  const toast = useToast();

  const loadNPCs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await npcService.listNPCs({ limit: 500 });
      setNpcs(data);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadNPCs();
  }, [loadNPCs]);

  const roles = useMemo(
    () => Array.from(new Set(npcs.map((n) => n.identity.role))).sort(),
    [npcs]
  );
  const speciesList = useMemo(
    () => Array.from(new Set(npcs.map((n) => n.identity.species))).sort(),
    [npcs]
  );

  const filteredNPCs = useMemo(() => {
    const query = search.trim().toLowerCase();
    const list = npcs.filter((npc) => {
      if (query && !npc.identity.name.toLowerCase().includes(query)) {
        return false;
      }
      if (roleFilter !== "all" && npc.identity.role !== roleFilter) {
        return false;
      }
      if (speciesFilter !== "all" && npc.identity.species !== speciesFilter) {
        return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "name_asc") return a.identity.name.localeCompare(b.identity.name);
      if (sortBy === "name_desc") return b.identity.name.localeCompare(a.identity.name);
      if (sortBy === "created_asc") {
        return (
          new Date(a.metadata.created_at).getTime() - new Date(b.metadata.created_at).getTime()
        );
      }
      return (
        new Date(b.metadata.created_at).getTime() - new Date(a.metadata.created_at).getTime()
      );
    });
  }, [npcs, search, roleFilter, speciesFilter, sortBy]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await npcService.deleteNPC(deleteTarget.identity.id);
      toast.success("Character deleted", `${deleteTarget.identity.name} was permanently removed.`);
      setDeleteTarget(null);
      await loadNPCs();
    } catch (err) {
      toast.error("Failed to delete character", extractApiErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return <LoadingState message="Fetching NPC records..." />;
  }

  if (error) {
    return (
      <ErrorBanner
        title="Could not retrieve NPC characters"
        message={error}
        onRetry={() => void loadNPCs()}
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Filter & Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-800/90 bg-[#101520] p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="grid flex-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name..."
              className="w-full rounded-lg border border-slate-800 bg-[#0b0e14] py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-1.5 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
          >
            <option value="all">All Roles</option>
            {roles.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <select
            value={speciesFilter}
            onChange={(e) => setSpeciesFilter(e.target.value)}
            className="rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-1.5 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
          >
            <option value="all">All Species</option>
            {speciesList.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5">
            <ArrowUpDown className="h-3.5 w-3.5 shrink-0 text-slate-500" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortBy)}
              className="w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-2.5 py-1.5 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
            >
              <option value="created_desc">Newest First</option>
              <option value="created_asc">Oldest First</option>
              <option value="name_asc">Name (A → Z)</option>
              <option value="name_desc">Name (Z → A)</option>
            </select>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 lg:justify-end">
          <div className="inline-flex rounded-lg border border-slate-800 bg-[#0b0e14] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`rounded-md p-1.5 transition ${
                viewMode === "table"
                  ? "bg-slate-800 text-slate-100"
                  : "text-slate-400 hover:text-slate-200"
              }`}
              title="Compact Table View"
            >
              <List className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("cards")}
              className={`rounded-md p-1.5 transition ${
                viewMode === "cards"
                  ? "bg-slate-800 text-slate-100"
                  : "text-slate-400 hover:text-slate-200"
              }`}
              title="Card View"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
          </div>

          <Link
            to="/create"
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-500"
          >
            <PlusSquare className="h-3.5 w-3.5" />
            Create Character
          </Link>
        </div>
      </div>

      {filteredNPCs.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" />}
          title={npcs.length === 0 ? "No NPC characters found" : "No matching NPCs"}
          description={
            npcs.length === 0
              ? "Create your first NPC character to begin building your character registry."
              : "Adjust your search query or role/species filters to see matching characters."
          }
          action={
            npcs.length === 0 ? (
              <Link
                to="/create"
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-500"
              >
                <PlusSquare className="h-3.5 w-3.5" />
                Create Character
              </Link>
            ) : undefined
          }
        />
      ) : viewMode === "table" ? (
        <div className="overflow-hidden rounded-xl border border-slate-800/90 bg-[#101520]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800/80 bg-[#0e131d] text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="px-4 py-3 font-medium">Character</th>
                  <th className="px-4 py-3 font-medium">Role &amp; Species</th>
                  <th className="px-4 py-3 font-medium">Main Personality Traits</th>
                  <th className="px-4 py-3 font-medium">Emotional State</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredNPCs.map((npc) => {
                  const topTraits = getTopPersonalityTraits(npc.personality, 3);
                  return (
                    <tr
                      key={npc.identity.id}
                      className="transition hover:bg-slate-800/25"
                    >
                      <td className="px-4 py-3">
                        <Link
                          to={`/npcs/${encodeURIComponent(npc.identity.id)}`}
                          className="font-medium text-slate-100 hover:text-indigo-300"
                        >
                          {npc.identity.name}
                        </Link>
                        <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                          {npc.identity.id} · Age {npc.identity.age}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-slate-200">{npc.identity.role}</div>
                        <div className="text-[11px] text-slate-400">{npc.identity.species}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          {topTraits.map((t) => (
                            <span
                              key={t.key}
                              className="rounded border border-slate-800 bg-[#0b0e14] px-2 py-0.5 font-mono text-[11px] text-slate-300"
                            >
                              {t.label} {t.value}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <EmotionBadge
                          emotion={npc.dynamic_state.current_emotion}
                          intensity={npc.dynamic_state.emotion_intensity}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <ActiveStatusBadge isActive={npc.metadata.is_active} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            to={`/npcs/${encodeURIComponent(npc.identity.id)}`}
                            className="rounded-md border border-slate-800 bg-[#0b0e14] p-1.5 text-slate-300 transition hover:border-slate-700 hover:text-white"
                            title="View Details"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Link>
                          <Link
                            to={`/npcs/${encodeURIComponent(npc.identity.id)}/edit`}
                            className="rounded-md border border-slate-800 bg-[#0b0e14] p-1.5 text-slate-300 transition hover:border-indigo-500/50 hover:text-indigo-300"
                            title="Edit Character"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(npc)}
                            className="rounded-md border border-slate-800 bg-[#0b0e14] p-1.5 text-slate-400 transition hover:border-rose-500/50 hover:text-rose-400"
                            title="Delete Character"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filteredNPCs.map((npc) => {
            const topTraits = getTopPersonalityTraits(npc.personality, 3);
            return (
              <div
                key={npc.identity.id}
                className="flex flex-col justify-between rounded-xl border border-slate-800/90 bg-[#101520] p-4 transition hover:border-slate-700"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        to={`/npcs/${encodeURIComponent(npc.identity.id)}`}
                        className="truncate text-sm font-semibold text-slate-100 hover:text-indigo-300"
                      >
                        {npc.identity.name}
                      </Link>
                      <p className="mt-0.5 text-xs text-slate-400">
                        {npc.identity.role} · {npc.identity.species} · Age {npc.identity.age}
                      </p>
                    </div>
                    <ActiveStatusBadge isActive={npc.metadata.is_active} />
                  </div>

                  <p className="mt-2.5 line-clamp-2 text-xs text-slate-400">
                    {npc.identity.character_description ||
                      npc.identity.background ||
                      "No background description provided."}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {topTraits.map((t) => (
                      <span
                        key={t.key}
                        className="rounded border border-slate-800 bg-[#0b0e14] px-2 py-0.5 font-mono text-[11px] text-slate-300"
                      >
                        {t.label}: {t.value}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-800/70 pt-3">
                  <div className="flex items-center gap-2">
                    <EmotionBadge
                      emotion={npc.dynamic_state.current_emotion}
                      intensity={npc.dynamic_state.emotion_intensity}
                    />
                    <span className="text-[11px] text-slate-500">
                      {formatRelativeTime(npc.metadata.created_at)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Link
                      to={`/npcs/${encodeURIComponent(npc.identity.id)}`}
                      className="rounded-md px-2 py-1 text-xs text-slate-300 hover:bg-slate-800"
                    >
                      Inspect
                    </Link>
                    <Link
                      to={`/npcs/${encodeURIComponent(npc.identity.id)}/edit`}
                      className="rounded-md px-2 py-1 text-xs text-indigo-300 hover:bg-indigo-500/10"
                    >
                      Edit
                    </Link>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(npc)}
                      className="rounded-md p-1 text-slate-400 hover:bg-rose-500/10 hover:text-rose-400"
                      title="Delete"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete NPC Character"
        description={`Are you sure you want to permanently delete "${deleteTarget?.identity.name}" (${deleteTarget?.identity.id})? This removes its persistent profile, dynamic state, memories, and relationships.`}
        confirmLabel="Delete Permanently"
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};


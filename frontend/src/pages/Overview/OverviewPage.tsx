import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  Clock,
  PlusSquare,
  RefreshCw,
  Sparkles,
  UserCheck,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CORE_PERSONALITY_TRAIT_META } from "../../data/attributeCatalog";
import { EmptyState, ErrorBanner, LoadingState } from "../../components/FeedbackStates";
import { ActiveStatusBadge, EmotionBadge } from "../../components/StatusBadge";
import { npcService } from "../../services/npcService";
import { NPCCharacter } from "../../types/npc";
import {
  extractApiErrorMessage,
  formatRelativeTime,
  getTopPersonalityTraits,
} from "../../utils/formatters";

export const OverviewPage: React.FC = () => {
  const [npcs, setNpcs] = useState<NPCCharacter[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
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
    void loadData();
  }, [loadData]);

  const stats = useMemo(() => {
    const total = npcs.length;
    const active = npcs.filter((n) => n.metadata.is_active).length;
    const available = npcs.filter(
      (n) => n.metadata.is_active && n.dynamic_state.health > 0
    ).length;

    const recentlyCreated = [...npcs]
      .sort(
        (a, b) =>
          new Date(b.metadata.created_at).getTime() - new Date(a.metadata.created_at).getTime()
      )
      .slice(0, 5);

    const recentlyUpdated = [...npcs]
      .sort(
        (a, b) =>
          new Date(b.metadata.last_updated).getTime() -
          new Date(a.metadata.last_updated).getTime()
      )
      .slice(0, 5);

    const personalityDistribution = CORE_PERSONALITY_TRAIT_META.map((meta) => {
      const avg =
        total === 0
          ? 0
          : Math.round(
              npcs.reduce((acc, npc) => acc + npc.personality[meta.key], 0) / total
            );
      return {
        trait: meta.label,
        average: avg,
      };
    });

    return {
      total,
      active,
      available,
      recentlyCreated,
      recentlyUpdated,
      personalityDistribution,
    };
  }, [npcs]);

  if (loading) {
    return <LoadingState message="Loading NPC overview metrics from backend..." />;
  }

  if (error) {
    return (
      <ErrorBanner
        title="Unable to load overview data from backend"
        message={error}
        onRetry={() => void loadData()}
      />
    );
  }

  if (npcs.length === 0) {
    return (
      <EmptyState
        icon={<Users className="h-5 w-5" />}
        title="No NPC characters registered yet"
        description="Your backend database is connected and ready. Create your first autonomous NPC character with custom backstory, traits, psychology, and knowledge."
        action={
          <Link
            to="/create"
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white transition hover:bg-indigo-500"
          >
            <PlusSquare className="h-4 w-4" />
            Create First NPC
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-slate-400">
          Live metrics computed from <span className="font-mono text-slate-200">{stats.total}</span>{" "}
          stored character records
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#101520] px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:text-slate-100"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
          <Link
            to="/create"
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-500"
          >
            <PlusSquare className="h-3.5 w-3.5" />
            Create NPC
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-800/90 bg-[#101520] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Total NPCs</span>
            <Users className="h-4 w-4 text-indigo-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-slate-100">
            {stats.total}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">Registered in backend storage</p>
        </div>

        <div className="rounded-xl border border-slate-800/90 bg-[#101520] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Active NPCs</span>
            <UserCheck className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-slate-100">
            {stats.active}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">Marked active via metadata.is_active</p>
        </div>

        <div className="rounded-xl border border-slate-800/90 bg-[#101520] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Currently Available</span>
            <Activity className="h-4 w-4 text-sky-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-slate-100">
            {stats.available}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">Active characters with health &gt; 0</p>
        </div>
      </div>

      {/* Personality Distribution Chart */}
      <div className="rounded-xl border border-slate-800/90 bg-[#101520] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-800/70">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <Sparkles className="h-4 w-4 text-indigo-400" />
              Core Personality Trait Distribution
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Mean trait scores (0–100) across all stored characters
            </p>
          </div>
        </div>

        <div className="mt-4 h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={stats.personalityDistribution}
              margin={{ top: 10, right: 16, left: -16, bottom: 28 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#1e283b" vertical={false} />
              <XAxis
                dataKey="trait"
                tick={{ fill: "#94a3b8", fontSize: 11 }}
                interval={0}
                angle={-30}
                textAnchor="end"
                axisLine={{ stroke: "#1e283b" }}
                tickLine={false}
              />
              <YAxis
                domain={[0, 100]}
                tick={{ fill: "#94a3b8", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: "rgba(99, 102, 241, 0.08)" }}
                contentStyle={{
                  backgroundColor: "#0b0e14",
                  borderColor: "#1e283b",
                  borderRadius: "8px",
                  fontSize: "12px",
                  color: "#e2e8f0",
                }}
              />
              <Bar dataKey="average" name="Mean Score" fill="#6366f1" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Recently Created & Recently Updated */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-800/90 bg-[#101520] p-4">
          <div className="flex items-center justify-between border-b border-slate-800/70 pb-3">
            <h2 className="text-sm font-semibold text-slate-100">Recently Created Characters</h2>
            <Link
              to="/npcs"
              className="inline-flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300"
            >
              View all
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="mt-3 divide-y divide-slate-800/60">
            {stats.recentlyCreated.map((npc) => {
              const topTraits = getTopPersonalityTraits(npc.personality, 2);
              return (
                <Link
                  key={npc.identity.id}
                  to={`/npcs/${encodeURIComponent(npc.identity.id)}`}
                  className="flex items-center justify-between gap-3 py-2.5 transition hover:bg-slate-800/30 rounded-lg px-2 -mx-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium text-slate-100">
                        {npc.identity.name}
                      </span>
                      <span className="text-xs text-slate-400">
                        {npc.identity.role} · {npc.identity.species}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                      {topTraits.map((t) => (
                        <span
                          key={t.key}
                          className="rounded border border-slate-800 bg-[#0b0e14] px-1.5 py-0.5 font-mono text-[10px]"
                        >
                          {t.label}: {t.value}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <ActiveStatusBadge isActive={npc.metadata.is_active} />
                    <div className="mt-1 flex items-center justify-end gap-1 text-[11px] text-slate-500">
                      <Clock className="h-3 w-3" />
                      {formatRelativeTime(npc.metadata.created_at)}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800/90 bg-[#101520] p-4">
          <div className="flex items-center justify-between border-b border-slate-800/70 pb-3">
            <h2 className="text-sm font-semibold text-slate-100">Recent Character Updates</h2>
            <Link
              to="/npcs"
              className="inline-flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300"
            >
              Manage
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="mt-3 divide-y divide-slate-800/60">
            {stats.recentlyUpdated.map((npc) => (
              <Link
                key={npc.identity.id}
                to={`/npcs/${encodeURIComponent(npc.identity.id)}`}
                className="flex items-center justify-between gap-3 py-2.5 transition hover:bg-slate-800/30 rounded-lg px-2 -mx-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium text-slate-100">
                      {npc.identity.name}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500 truncate">
                      {npc.identity.id}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-xs text-slate-400">
                    <EmotionBadge
                      emotion={npc.dynamic_state.current_emotion}
                      intensity={npc.dynamic_state.emotion_intensity}
                    />
                    {npc.dynamic_state.current_location && (
                      <span className="truncate text-[11px] text-slate-500">
                        @ {npc.dynamic_state.current_location}
                      </span>
                    )}
                  </div>
                </div>
                <div className="shrink-0 text-right text-[11px] text-slate-400">
                  Updated {formatRelativeTime(npc.metadata.last_updated)}
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};


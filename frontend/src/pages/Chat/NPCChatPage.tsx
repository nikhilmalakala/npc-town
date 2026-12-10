import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  Bot,
  Check,
  Edit3,
  Eye,
  Loader2,
  MessageSquare,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  Search,
  Send,
  SlidersHorizontal,
  Trash2,
  User,
  X,
} from "lucide-react";
import { ConfirmModal } from "../../components/ConfirmModal";
import { EmptyState, ErrorBanner, LoadingState } from "../../components/FeedbackStates";
import { EmotionBadge } from "../../components/StatusBadge";
import { useToast } from "../../hooks/useToast";
import { chatService } from "../../services/chatService";
import { npcService } from "../../services/npcService";
import {
  CharacterConsistencyOption,
  CharacterContextSnapshot,
  ChatMessage,
  ConversationDetail,
  ConversationSettings,
  ConversationSummary,
  LLMStatusResponse,
  MemoryUsageOption,
  NPCCharacter,
  ResponseLengthOption,
} from "../../types/npc";
import {
  extractApiErrorMessage,
  formatRelativeTime,
  formatTimestamp,
  getTopPersonalityTraits,
} from "../../utils/formatters";

const STORAGE_LAST_NPC = "npc_engine_chat_last_npc";
const STORAGE_LAST_CONV_PREFIX = "npc_engine_chat_last_conv_";

const DEFAULT_CONV_SETTINGS: ConversationSettings = {
  creativity: 0.7,
  response_length: "balanced",
  memory_usage: "balanced",
  character_consistency: "strict",
};

export const NPCChatPage: React.FC = () => {
  const { npcId: routeNpcId } = useParams<{ npcId?: string }>();
  const navigate = useNavigate();
  const toast = useToast();

  const [npcs, setNpcs] = useState<NPCCharacter[]>([]);
  const [selectedNpcId, setSelectedNpcId] = useState<string>("");
  const [npcSearch, setNpcSearch] = useState("");

  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConv, setActiveConv] = useState<ConversationDetail | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const [llmStatus, setLlmStatus] = useState<LLMStatusResponse | null>(null);
  const [loadingInit, setLoadingInit] = useState(true);
  const [loadingConv, setLoadingConv] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [chatError, setChatError] = useState<string | null>(null);

  const [composerText, setComposerText] = useState("");
  const [rightPanelOpen, setRightPanelOpen] = useState(true);
  const [rightTab, setRightTab] = useState<"context" | "settings">("context");
  const [inspectedSnapshot, setInspectedSnapshot] = useState<CharacterContextSnapshot | null>(
    null
  );

  // Rename conversation inline
  const [renamingConvId, setRenamingConvId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");

  // Delete conversation confirmation
  const [deleteTarget, setDeleteTarget] = useState<ConversationSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const loadInitial = useCallback(async () => {
    setLoadingInit(true);
    setError(null);
    try {
      const [npcList, status] = await Promise.all([
        npcService.listNPCs({ limit: 500 }),
        chatService.getStatus(),
      ]);
      setNpcs(npcList);
      setLlmStatus(status);

      if (npcList.length > 0) {
        const storedNpc = window.localStorage.getItem(STORAGE_LAST_NPC) ?? "";
        const preferred =
          (routeNpcId && npcList.some((n) => n.identity.id === routeNpcId) && routeNpcId) ||
          (storedNpc && npcList.some((n) => n.identity.id === storedNpc) && storedNpc) ||
          npcList[0].identity.id;
        setSelectedNpcId(preferred);
      }
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setLoadingInit(false);
    }
  }, [routeNpcId]);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  const loadNPCConversations = useCallback(async (npcId: string) => {
    if (!npcId) return;
    setLoadingConv(true);
    setChatError(null);
    window.localStorage.setItem(STORAGE_LAST_NPC, npcId);
    try {
      const list = await chatService.listConversations(npcId);
      setConversations(list);

      const savedConvId = window.localStorage.getItem(`${STORAGE_LAST_CONV_PREFIX}${npcId}`);
      const targetConvId =
        (savedConvId && list.some((c) => c.id === savedConvId) && savedConvId) ||
        list[0]?.id ||
        null;

      if (targetConvId) {
        const detail = await chatService.getConversation(targetConvId);
        setActiveConv(detail);
        setMessages(detail.messages);
        const lastNpcMsg = [...detail.messages]
          .reverse()
          .find((m) => m.sender_type === "npc" && m.metadata?.context_inspector);
        setInspectedSnapshot(lastNpcMsg?.metadata?.context_inspector ?? null);
      } else {
        setActiveConv(null);
        setMessages([]);
        setInspectedSnapshot(null);
      }
    } catch (err) {
      setChatError(extractApiErrorMessage(err));
    } finally {
      setLoadingConv(false);
    }
  }, []);

  useEffect(() => {
    if (selectedNpcId) {
      void loadNPCConversations(selectedNpcId);
    }
  }, [selectedNpcId, loadNPCConversations]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, sending]);

  const selectedNpc = useMemo(
    () => npcs.find((n) => n.identity.id === selectedNpcId) ?? null,
    [npcs, selectedNpcId]
  );

  const filteredNPCs = useMemo(() => {
    const q = npcSearch.trim().toLowerCase();
    if (!q) return npcs;
    return npcs.filter(
      (n) =>
        n.identity.name.toLowerCase().includes(q) ||
        n.identity.role.toLowerCase().includes(q) ||
        n.identity.species.toLowerCase().includes(q)
    );
  }, [npcs, npcSearch]);

  const handleSelectNpc = (npcId: string) => {
    setSelectedNpcId(npcId);
    navigate(`/chat/${encodeURIComponent(npcId)}`, { replace: true });
  };

  const handleOpenConversation = async (convId: string) => {
    if (!selectedNpcId) return;
    setLoadingConv(true);
    setChatError(null);
    try {
      const detail = await chatService.getConversation(convId);
      setActiveConv(detail);
      setMessages(detail.messages);
      window.localStorage.setItem(`${STORAGE_LAST_CONV_PREFIX}${selectedNpcId}`, convId);
      const lastNpcMsg = [...detail.messages]
        .reverse()
        .find((m) => m.sender_type === "npc" && m.metadata?.context_inspector);
      setInspectedSnapshot(lastNpcMsg?.metadata?.context_inspector ?? null);
    } catch (err) {
      toast.error("Failed to open conversation", extractApiErrorMessage(err));
    } finally {
      setLoadingConv(false);
    }
  };

  const handleNewConversation = async () => {
    if (!selectedNpcId || !selectedNpc) return;
    try {
      const created = await chatService.createConversation(selectedNpcId, {
        title: `Session with ${selectedNpc.identity.name}`,
        settings: activeConv?.settings ?? DEFAULT_CONV_SETTINGS,
      });
      window.localStorage.setItem(`${STORAGE_LAST_CONV_PREFIX}${selectedNpcId}`, created.id);
      setConversations((prev) => [created, ...prev]);
      setActiveConv(created);
      setMessages(created.messages);
      setInspectedSnapshot(null);
      setChatError(null);
      toast.success("New conversation started");
    } catch (err) {
      toast.error("Could not start conversation", extractApiErrorMessage(err));
    }
  };

  const handleSaveRename = async (convId: string) => {
    const trimmed = renameDraft.trim();
    if (!trimmed) return;
    try {
      const updated = await chatService.updateConversation(convId, { title: trimmed });
      setConversations((prev) =>
        prev.map((c) => (c.id === convId ? { ...c, title: updated.title } : c))
      );
      if (activeConv?.id === convId) {
        setActiveConv(updated);
      }
      setRenamingConvId(null);
      toast.success("Conversation renamed");
    } catch (err) {
      toast.error("Rename failed", extractApiErrorMessage(err));
    }
  };

  const handleConfirmDeleteConv = async () => {
    if (!deleteTarget || !selectedNpcId) return;
    setDeleting(true);
    try {
      await chatService.deleteConversation(deleteTarget.id);
      toast.success("Conversation deleted");
      setDeleteTarget(null);
      await loadNPCConversations(selectedNpcId);
    } catch (err) {
      toast.error("Delete failed", extractApiErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const handleUpdateSettings = async (patch: Partial<ConversationSettings>) => {
    if (!activeConv) return;
    const optimistic: ConversationSettings = { ...activeConv.settings, ...patch };
    setActiveConv({ ...activeConv, settings: optimistic });
    try {
      const updated = await chatService.updateConversation(activeConv.id, { settings: patch });
      setActiveConv(updated);
      setConversations((prev) =>
        prev.map((c) => (c.id === updated.id ? { ...c, settings: updated.settings } : c))
      );
    } catch (err) {
      toast.error("Failed to save conversation settings", extractApiErrorMessage(err));
    }
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const content = composerText.trim();
    if (!content || !selectedNpcId || sending) return;

    setSending(true);
    setChatError(null);
    try {
      let targetConv = activeConv;
      if (!targetConv) {
        targetConv = await chatService.createConversation(selectedNpcId, {
          title: content.slice(0, 48),
          settings: DEFAULT_CONV_SETTINGS,
        });
        window.localStorage.setItem(
          `${STORAGE_LAST_CONV_PREFIX}${selectedNpcId}`,
          targetConv.id
        );
        setActiveConv(targetConv);
        setConversations((prev) => [targetConv!, ...prev]);
      }

      const result = await chatService.sendMessage(targetConv.id, {
        content,
        player_id: "player",
      });

      setComposerText("");
      setMessages((prev) => [...prev, result.player_message, result.npc_message]);
      setInspectedSnapshot(result.context_inspector);

      // Refresh NPC state & conversation list silently so dynamic emotional shifts reflect in header
      const [refreshedNpc, refreshedConvs] = await Promise.all([
        npcService.getNPC(selectedNpcId),
        chatService.listConversations(selectedNpcId),
      ]);
      setNpcs((prev) => prev.map((n) => (n.identity.id === selectedNpcId ? refreshedNpc : n)));
      setConversations(refreshedConvs);
      if (result.memory_stored) {
        toast.info("New memory stored", String(result.memory_stored.summary ?? ""));
      }
    } catch (err) {
      const msg = extractApiErrorMessage(err);
      setChatError(msg);
      toast.error("Response generation failed", msg);
    } finally {
      setSending(false);
    }
  };

  if (loadingInit) {
    return <LoadingState message="Loading NPCs and chat runtime..." />;
  }

  if (error) {
    return (
      <ErrorBanner
        title="Unable to initialize NPC Chat"
        message={error}
        onRetry={() => void loadInitial()}
      />
    );
  }

  if (npcs.length === 0) {
    return (
      <EmptyState
        icon={<MessageSquare className="h-5 w-5" />}
        title="No NPC characters available for chat"
        description="Create at least one NPC in the Character Builder before starting a character-conditioned conversation."
        action={
          <Link
            to="/create"
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500"
          >
            <Plus className="h-4 w-4" /> Create Character
          </Link>
        }
      />
    );
  }

  const topTraits = selectedNpc ? getTopPersonalityTraits(selectedNpc.personality, 4) : [];
  const activeSettings = activeConv?.settings ?? DEFAULT_CONV_SETTINGS;

  return (
    <div className="space-y-3">
      {/* Backend LLM Provider Configuration Alert */}
      {llmStatus && !llmStatus.configured && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-950/20 px-4 py-3 text-xs">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <div>
              <span className="font-semibold text-amber-200">
                LLM Provider Not Configured on Backend:
              </span>{" "}
              <span className="text-amber-300/90">{llmStatus.detail}</span>
            </div>
          </div>
          <Link
            to="/settings"
            className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1 font-medium text-amber-200 hover:bg-amber-500/20"
          >
            Check Status
          </Link>
        </div>
      )}

      {/* Main 3-Pane Studio Layout */}
      <div
        className={`grid gap-4 min-h-[calc(100vh-11.5rem)] ${
          rightPanelOpen
            ? "lg:grid-cols-[290px_1fr] xl:grid-cols-[290px_1fr_340px]"
            : "lg:grid-cols-[290px_1fr]"
        }`}
      >
        {/* LEFT PANE: NPC Selector & Conversations */}
        <div className="flex flex-col gap-3 rounded-xl border border-slate-800/90 bg-[#101520] p-3">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              Select NPC ({npcs.length})
            </div>
            <div className="relative mt-2">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={npcSearch}
                onChange={(e) => setNpcSearch(e.target.value)}
                placeholder="Search NPCs..."
                className="w-full rounded-lg border border-slate-800 bg-[#0b0e14] py-1.5 pl-8 pr-2.5 text-xs text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="mt-2 max-h-48 space-y-1 overflow-y-auto pr-1">
              {filteredNPCs.map((npc) => {
                const isSelected = npc.identity.id === selectedNpcId;
                return (
                  <button
                    key={npc.identity.id}
                    type="button"
                    onClick={() => handleSelectNpc(npc.identity.id)}
                    className={`w-full rounded-lg border px-2.5 py-2 text-left transition ${
                      isSelected
                        ? "border-indigo-500/40 bg-indigo-500/12 text-slate-100"
                        : "border-transparent bg-[#0b0e14]/60 text-slate-300 hover:border-slate-800 hover:bg-[#141b29]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-medium">{npc.identity.name}</span>
                      <span className="text-[10px] capitalize text-slate-400">
                        {npc.dynamic_state.current_emotion}
                      </span>
                    </div>
                    <div className="truncate text-[11px] text-slate-400">
                      {npc.identity.role} · {npc.identity.species}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-1 flex-col border-t border-slate-800/80 pt-3 min-h-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                Conversations ({conversations.length})
              </span>
              <button
                type="button"
                onClick={() => void handleNewConversation()}
                className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-indigo-500"
              >
                <Plus className="h-3 w-3" />
                New
              </button>
            </div>

            <div className="mt-2 flex-1 space-y-1.5 overflow-y-auto pr-1">
              {conversations.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-800 p-3 text-center text-[11px] text-slate-500">
                  No conversations yet with {selectedNpc?.identity.name}. Click New or send a
                  message to start one.
                </p>
              ) : (
                conversations.map((conv) => {
                  const isActive = activeConv?.id === conv.id;
                  const isRenaming = renamingConvId === conv.id;
                  return (
                    <div
                      key={conv.id}
                      className={`group rounded-lg border p-2 transition ${
                        isActive
                          ? "border-indigo-500/40 bg-[#141b29]"
                          : "border-slate-800/70 bg-[#0b0e14]/60 hover:border-slate-700"
                      }`}
                    >
                      {isRenaming ? (
                        <div className="flex items-center gap-1">
                          <input
                            type="text"
                            value={renameDraft}
                            onChange={(e) => setRenameDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") void handleSaveRename(conv.id);
                              if (e.key === "Escape") setRenamingConvId(null);
                            }}
                            autoFocus
                            className="w-full rounded border border-indigo-500/50 bg-[#0b0e14] px-2 py-0.5 text-xs text-slate-100 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => void handleSaveRename(conv.id)}
                            className="rounded p-1 text-emerald-400 hover:bg-slate-800"
                          >
                            <Check className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setRenamingConvId(null)}
                            className="rounded p-1 text-slate-400 hover:bg-slate-800"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleOpenConversation(conv.id)}
                            className="min-w-0 flex-1 text-left"
                          >
                            <div className="truncate text-xs font-medium text-slate-200">
                              {conv.title}
                            </div>
                            <div className="mt-0.5 flex items-center gap-2 text-[10px] text-slate-500">
                              <span>{conv.message_count} msgs</span>
                              <span>·</span>
                              <span>{formatRelativeTime(conv.updated_at)}</span>
                            </div>
                          </button>
                          <div className="flex shrink-0 items-center gap-0.5 opacity-70 group-hover:opacity-100">
                            <button
                              type="button"
                              onClick={() => {
                                setRenamingConvId(conv.id);
                                setRenameDraft(conv.title);
                              }}
                              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-indigo-300"
                              title="Rename conversation"
                            >
                              <Edit3 className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(conv)}
                              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-rose-400"
                              title="Delete conversation"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* CENTER PANE: Active Conversation */}
        <div className="flex min-w-0 flex-col rounded-xl border border-slate-800/90 bg-[#101520]">
          {/* Selected NPC Banner */}
          {selectedNpc && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 px-4 py-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    to={`/npcs/${encodeURIComponent(selectedNpc.identity.id)}`}
                    className="text-sm font-semibold text-slate-100 hover:text-indigo-300"
                  >
                    {selectedNpc.identity.name}
                  </Link>
                  <span className="text-xs text-slate-400">
                    {selectedNpc.identity.role} · {selectedNpc.identity.species}
                  </span>
                  <EmotionBadge
                    emotion={selectedNpc.dynamic_state.current_emotion}
                    intensity={selectedNpc.dynamic_state.emotion_intensity}
                  />
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                  {topTraits.map((t) => (
                    <span
                      key={t.key}
                      className="rounded border border-slate-800 bg-[#0b0e14] px-1.5 py-0.5 font-mono text-[10px] text-slate-300"
                    >
                      {t.label} {t.value}
                    </span>
                  ))}
                  {activeConv && (
                    <span className="ml-1 truncate text-slate-500">
                      Active: <span className="text-slate-300">{activeConv.title}</span>
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setRightPanelOpen(true);
                    setRightTab("settings");
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-[#0b0e14] px-2.5 py-1.5 text-xs text-slate-300 hover:border-slate-700"
                  title="Conversation Settings"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Settings</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRightPanelOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-[#0b0e14] px-2.5 py-1.5 text-xs text-slate-300 hover:border-slate-700"
                  title="Toggle Context Inspector"
                >
                  {rightPanelOpen ? (
                    <PanelRightClose className="h-3.5 w-3.5" />
                  ) : (
                    <PanelRightOpen className="h-3.5 w-3.5" />
                  )}
                  <span className="hidden sm:inline">Inspector</span>
                </button>
              </div>
            </div>
          )}

          {/* Message History */}
          <div className="flex-1 space-y-4 overflow-y-auto p-4 max-h-[60vh] min-h-[340px]">
            {loadingConv ? (
              <div className="flex h-full items-center justify-center py-12 text-xs text-slate-400">
                <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-400" />
                Loading conversation history...
              </div>
            ) : messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center py-12 text-center">
                <Bot className="h-8 w-8 text-indigo-400/70" />
                <p className="mt-3 text-sm font-medium text-slate-200">
                  Start talking with {selectedNpc?.identity.name}
                </p>
                <p className="mt-1 max-w-md text-xs text-slate-400">
                  Responses are conditioned on {selectedNpc?.identity.name}&apos;s personality,
                  backstory, known facts, beliefs, secrets, memories, goals, relationships, and
                  emotional state.
                </p>
              </div>
            ) : (
              messages.map((msg) => {
                const isPlayer = msg.sender_type === "player";
                const snapshot = msg.metadata?.context_inspector;
                return (
                  <div
                    key={msg.id}
                    className={`flex gap-3 ${isPlayer ? "justify-end" : "justify-start"}`}
                  >
                    {!isPlayer && (
                      <div className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-indigo-500/30 bg-indigo-500/15 text-indigo-300">
                        <Bot className="h-3.5 w-3.5" />
                      </div>
                    )}

                    <div
                      className={`max-w-[82%] rounded-xl border px-3.5 py-2.5 text-sm ${
                        isPlayer
                          ? "border-indigo-500/30 bg-indigo-600/20 text-slate-100"
                          : "border-slate-800 bg-[#0b0e14] text-slate-200"
                      }`}
                    >
                      <div className="mb-1 flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-400">
                        <span className="font-medium text-slate-300">
                          {isPlayer ? "Developer / Player" : selectedNpc?.identity.name ?? "NPC"}
                        </span>
                        <span className="font-mono text-[10px]">
                          {formatTimestamp(msg.timestamp)}
                        </span>
                      </div>

                      <div className="whitespace-pre-wrap leading-relaxed text-[13px]">
                        {msg.content}
                      </div>

                      {!isPlayer && snapshot && (
                        <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-800/80 pt-1.5 text-[10px] text-slate-400">
                          <span className="truncate">
                            Tone: {snapshot.decision_summary.tone || "in-character"}
                            {snapshot.decision_summary.behavioral_stance
                              ? ` · ${snapshot.decision_summary.behavioral_stance}`
                              : ""}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setInspectedSnapshot(snapshot);
                              setRightPanelOpen(true);
                              setRightTab("context");
                            }}
                            className="inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-indigo-300 hover:bg-indigo-500/15"
                          >
                            <Eye className="h-3 w-3" />
                            Inspect Context
                          </button>
                        </div>
                      )}
                    </div>

                    {isPlayer && (
                      <div className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-300">
                        <User className="h-3.5 w-3.5" />
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {sending && (
              <div className="flex items-center gap-3">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-indigo-500/30 bg-indigo-500/15 text-indigo-300">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#0b0e14] px-3.5 py-2 text-xs text-slate-400">
                  Building character context &amp; generating {selectedNpc?.identity.name}&apos;s
                  response...
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {chatError && (
            <div className="mx-4 mb-2 rounded-lg border border-rose-500/30 bg-rose-950/30 px-3 py-2 text-xs text-rose-200">
              {chatError}
            </div>
          )}

          {/* Multiline Composer */}
          <form
            onSubmit={(e) => void handleSendMessage(e)}
            className="border-t border-slate-800/80 p-3"
          >
            <div className="flex items-end gap-2">
              <textarea
                rows={2}
                value={composerText}
                onChange={(e) => setComposerText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void handleSendMessage();
                  }
                }}
                placeholder={`Message ${selectedNpc?.identity.name ?? "NPC"}... (Enter to send, Shift+Enter for newline)`}
                className="flex-1 resize-y rounded-xl border border-slate-800 bg-[#0b0e14] px-3.5 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={sending || !composerText.trim()}
                className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-indigo-600 px-4 text-xs font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50"
              >
                {sending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                <span>Send</span>
              </button>
            </div>
          </form>
        </div>

        {/* RIGHT COLLAPSIBLE PANEL: Character Context Inspector & Conversation Settings */}
        {rightPanelOpen && (
          <div className="flex flex-col rounded-xl border border-slate-800/90 bg-[#101520]">
            <div className="flex items-center border-b border-slate-800/80 p-2 gap-1">
              <button
                type="button"
                onClick={() => setRightTab("context")}
                className={`flex-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                  rightTab === "context"
                    ? "bg-indigo-600 text-white"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                Character Context
              </button>
              <button
                type="button"
                onClick={() => setRightTab("settings")}
                className={`flex-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                  rightTab === "settings"
                    ? "bg-indigo-600 text-white"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                Chat Settings
              </button>
            </div>

            {rightTab === "context" ? (
              <div className="flex-1 space-y-3 overflow-y-auto p-3.5 text-xs max-h-[72vh]">
                {inspectedSnapshot ? (
                  <>
                    <div className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 p-3 space-y-1.5">
                      <div className="font-semibold text-indigo-200">
                        Structured Decision Summary
                      </div>
                      <div>
                        <span className="text-slate-400">Tone:</span>{" "}
                        <span className="text-slate-100">
                          {inspectedSnapshot.decision_summary.tone || "—"}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400">Stance:</span>{" "}
                        <span className="text-slate-100">
                          {inspectedSnapshot.decision_summary.behavioral_stance || "—"}
                        </span>
                      </div>
                      {inspectedSnapshot.decision_summary.knowledge_used.length > 0 && (
                        <div>
                          <span className="text-slate-400">Knowledge Used:</span>{" "}
                          <span className="text-emerald-300">
                            {inspectedSnapshot.decision_summary.knowledge_used.join(", ")}
                          </span>
                        </div>
                      )}
                      {inspectedSnapshot.decision_summary.knowledge_withheld.length > 0 && (
                        <div>
                          <span className="text-slate-400">Withheld:</span>{" "}
                          <span className="text-amber-300">
                            {inspectedSnapshot.decision_summary.knowledge_withheld.join(", ")}
                          </span>
                        </div>
                      )}
                      <div>
                        <span className="text-slate-400">Uncertainty Acknowledged:</span>{" "}
                        <span className="font-mono text-slate-200">
                          {inspectedSnapshot.decision_summary.uncertainty_acknowledged
                            ? "Yes"
                            : "No"}
                        </span>
                      </div>
                    </div>

                    <ContextBlock
                      title="Model & Generation Settings"
                      data={inspectedSnapshot.generation_settings}
                    />
                    <ContextBlock
                      title="Current Emotional State"
                      data={inspectedSnapshot.current_emotional_state}
                    />
                    <ContextBlock
                      title="Personality Attributes Used"
                      data={inspectedSnapshot.personality_attributes_used}
                    />
                    {inspectedSnapshot.custom_attributes_used.length > 0 && (
                      <ContextBlock
                        title={`Custom Attributes (${inspectedSnapshot.custom_attributes_used.length})`}
                        data={inspectedSnapshot.custom_attributes_used}
                      />
                    )}
                    <ContextBlock
                      title="Relevant Knowledge & Disclosure"
                      data={inspectedSnapshot.relevant_knowledge}
                    />
                    <ContextBlock
                      title={`Memories Retrieved (${inspectedSnapshot.relevant_memories.length})`}
                      data={inspectedSnapshot.relevant_memories}
                    />
                    <ContextBlock
                      title={`Relationships Used (${inspectedSnapshot.relevant_relationships.length})`}
                      data={inspectedSnapshot.relevant_relationships}
                    />
                    <ContextBlock
                      title={`Influencing Goals (${inspectedSnapshot.influencing_goals.length})`}
                      data={inspectedSnapshot.influencing_goals}
                    />
                  </>
                ) : (
                  selectedNpc && (
                    <div className="space-y-3">
                      <p className="text-[11px] text-slate-400">
                        Live character baseline for{" "}
                        <span className="font-medium text-slate-200">
                          {selectedNpc.identity.name}
                        </span>
                        . Send a message or click &quot;Inspect Context&quot; on any NPC reply to
                        view exact per-turn retrieval and decision metadata.
                      </p>
                      <ContextBlock title="Dynamic State" data={selectedNpc.dynamic_state} />
                      <ContextBlock title="Personality" data={selectedNpc.personality} />
                      {selectedNpc.custom_attributes.length > 0 && (
                        <ContextBlock
                          title="Flexible Custom Attributes"
                          data={selectedNpc.custom_attributes}
                        />
                      )}
                      <ContextBlock title="Psychology" data={selectedNpc.psychology} />
                      <ContextBlock title="Knowledge" data={selectedNpc.knowledge} />
                      <ContextBlock title="Goals" data={selectedNpc.goals} />
                    </div>
                  )
                )}
              </div>
            ) : (
              <div className="flex-1 space-y-4 overflow-y-auto p-4 text-xs">
                {!activeConv && (
                  <p className="rounded-lg border border-slate-800 bg-[#0b0e14] p-2.5 text-[11px] text-slate-400">
                    Start or select a conversation to persist settings per conversation.
                  </p>
                )}

                <div>
                  <div className="flex justify-between">
                    <label className="font-medium text-slate-200">Response Creativity</label>
                    <span className="font-mono text-indigo-300">
                      {activeSettings.creativity.toFixed(2)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    Controls LLM sampling temperature (0.0 deterministic → 1.0 expressive).
                  </p>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    disabled={!activeConv}
                    value={activeSettings.creativity}
                    onChange={(e) =>
                      void handleUpdateSettings({ creativity: Number(e.target.value) })
                    }
                    className="studio-slider mt-2 w-full"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-200">Response Length</label>
                  <select
                    disabled={!activeConv}
                    value={activeSettings.response_length}
                    onChange={(e) =>
                      void handleUpdateSettings({
                        response_length: e.target.value as ResponseLengthOption,
                      })
                    }
                    className="mt-1.5 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-1.5 text-xs text-slate-200 disabled:opacity-60"
                  >
                    <option value="concise">Concise (1-3 sentences)</option>
                    <option value="balanced">Balanced (2-5 sentences)</option>
                    <option value="detailed">Detailed</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-200">Memory Usage</label>
                  <select
                    disabled={!activeConv}
                    value={activeSettings.memory_usage}
                    onChange={(e) =>
                      void handleUpdateSettings({
                        memory_usage: e.target.value as MemoryUsageOption,
                      })
                    }
                    className="mt-1.5 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-1.5 text-xs text-slate-200 disabled:opacity-60"
                  >
                    <option value="off">Off (no retrieval or storage)</option>
                    <option value="minimal">Minimal (top 3 memories)</option>
                    <option value="balanced">Balanced (top 6 memories)</option>
                    <option value="deep">Deep (top 12 memories)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-200">Character Consistency</label>
                  <select
                    disabled={!activeConv}
                    value={activeSettings.character_consistency}
                    onChange={(e) =>
                      void handleUpdateSettings({
                        character_consistency: e.target.value as CharacterConsistencyOption,
                      })
                    }
                    className="mt-1.5 w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-1.5 text-xs text-slate-200 disabled:opacity-60"
                  >
                    <option value="strict">Strict (maximum trait &amp; rule fidelity)</option>
                    <option value="balanced">Balanced</option>
                    <option value="flexible">Flexible</option>
                  </select>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Conversation"
        description={`Permanently delete conversation "${deleteTarget?.title}" and all of its messages?`}
        confirmLabel="Delete Conversation"
        loading={deleting}
        onConfirm={() => void handleConfirmDeleteConv()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

const ContextBlock: React.FC<{ title: string; data: unknown }> = ({ title, data }) => (
  <details className="rounded-lg border border-slate-800 bg-[#0b0e14]" open>
    <summary className="cursor-pointer px-3 py-2 text-[11px] font-semibold text-slate-200">
      {title}
    </summary>
    <pre className="max-h-48 overflow-auto border-t border-slate-800/80 px-3 py-2 font-mono text-[10px] text-slate-300">
      {JSON.stringify(data, null, 2)}
    </pre>
  </details>
);


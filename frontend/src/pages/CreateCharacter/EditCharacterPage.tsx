import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { CharacterFormStudio } from "../../components/CharacterFormStudio";
import { ErrorBanner, LoadingState } from "../../components/FeedbackStates";
import { useToast } from "../../hooks/useToast";
import { npcService } from "../../services/npcService";
import { NPCCharacter, NPCCreatePayload } from "../../types/npc";
import { extractApiErrorMessage } from "../../utils/formatters";
import { npcToPayload } from "../../utils/npcDefaults";

export const EditCharacterPage: React.FC = () => {
  const { npcId = "" } = useParams<{ npcId: string }>();
  const navigate = useNavigate();
  const toast = useToast();

  const [npc, setNpc] = useState<NPCCharacter | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadNPC = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await npcService.getNPC(npcId);
      setNpc(data);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [npcId]);

  useEffect(() => {
    void loadNPC();
  }, [loadNPC]);

  const initialPayload = useMemo(() => (npc ? npcToPayload(npc) : null), [npc]);

  const handleSubmit = async (payload: NPCCreatePayload) => {
    setSubmitting(true);
    try {
      const updated = await npcService.updateNPC(npcId, payload);
      toast.success("Character updated", `${updated.identity.name} changes persisted to backend.`);
      navigate(`/npcs/${encodeURIComponent(updated.identity.id)}`);
    } catch (err) {
      toast.error("Failed to update character", extractApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingState message="Loading character definition for editing..." />;
  if (error || !initialPayload) {
    return (
      <ErrorBanner
        title="Could not load character for editing"
        message={error ?? "Character not found."}
        onRetry={() => void loadNPC()}
      />
    );
  }

  return (
    <CharacterFormStudio
      mode="edit"
      initialPayload={initialPayload}
      existingNpcId={npcId}
      submitting={submitting}
      onSubmit={handleSubmit}
      onCancel={() => navigate(`/npcs/${encodeURIComponent(npcId)}`)}
    />
  );
};


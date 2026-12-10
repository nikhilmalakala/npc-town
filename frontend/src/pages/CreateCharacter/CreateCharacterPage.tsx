import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CharacterFormStudio } from "../../components/CharacterFormStudio";
import { useToast } from "../../hooks/useToast";
import { npcService } from "../../services/npcService";
import { NPCCreatePayload } from "../../types/npc";
import { extractApiErrorMessage } from "../../utils/formatters";
import { createDefaultNPCPayload } from "../../utils/npcDefaults";

export const CreateCharacterPage: React.FC = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const [submitting, setSubmitting] = useState(false);

  const initialPayload = useMemo(() => createDefaultNPCPayload(), []);

  const handleSubmit = async (payload: NPCCreatePayload) => {
    setSubmitting(true);
    try {
      const created = await npcService.createNPC(payload);
      toast.success("Character created", `${created.identity.name} (${created.identity.id}) saved.`);
      navigate(`/npcs/${encodeURIComponent(created.identity.id)}`);
    } catch (err) {
      toast.error("Failed to create character", extractApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <CharacterFormStudio
      mode="create"
      initialPayload={initialPayload}
      submitting={submitting}
      onSubmit={handleSubmit}
      onCancel={() => navigate("/npcs")}
    />
  );
};


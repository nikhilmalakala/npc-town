import { apiClient } from "./api";
import {
  DeleteResponse,
  DynamicState,
  DynamicStateUpdate,
  HealthResponse,
  MemoryAppendRequest,
  MemoryEntry,
  MemoryStore,
  MemoryUpdate,
  NPCCharacter,
  NPCCreatePayload,
  NPCUpdatePayload,
  Relationship,
  RelationshipUpdate,
} from "../types/npc";

export const npcService = {
  async checkHealth(): Promise<HealthResponse> {
    const { data } = await apiClient.get<HealthResponse>("/health");
    return data;
  },

  async listNPCs(params?: {
    skip?: number;
    limit?: number;
    species?: string;
    role?: string;
    is_active?: boolean;
  }): Promise<NPCCharacter[]> {
    const { data } = await apiClient.get<NPCCharacter[]>("/npcs", { params });
    return data;
  },

  async getNPC(npcId: string): Promise<NPCCharacter> {
    const { data } = await apiClient.get<NPCCharacter>(`/npcs/${encodeURIComponent(npcId)}`);
    return data;
  },

  async createNPC(payload: NPCCreatePayload): Promise<NPCCharacter> {
    const { data } = await apiClient.post<NPCCharacter>("/npcs", payload);
    return data;
  },

  async updateNPC(npcId: string, payload: NPCUpdatePayload): Promise<NPCCharacter> {
    const { data } = await apiClient.put<NPCCharacter>(
      `/npcs/${encodeURIComponent(npcId)}`,
      payload
    );
    return data;
  },

  async deleteNPC(npcId: string): Promise<DeleteResponse> {
    const { data } = await apiClient.delete<DeleteResponse>(
      `/npcs/${encodeURIComponent(npcId)}`
    );
    return data;
  },

  async updateDynamicState(npcId: string, patch: DynamicStateUpdate): Promise<DynamicState> {
    const { data } = await apiClient.patch<DynamicState>(
      `/npcs/${encodeURIComponent(npcId)}/state`,
      patch
    );
    return data;
  },

  async getMemory(npcId: string): Promise<MemoryStore> {
    const { data } = await apiClient.get<MemoryStore>(
      `/npcs/${encodeURIComponent(npcId)}/memory`
    );
    return data;
  },

  async appendMemory(npcId: string, request: MemoryAppendRequest): Promise<MemoryEntry> {
    const { data } = await apiClient.post<MemoryEntry>(
      `/npcs/${encodeURIComponent(npcId)}/memory`,
      request
    );
    return data;
  },

  async updateMemory(
    npcId: string,
    memoryId: string,
    patch: MemoryUpdate
  ): Promise<MemoryEntry> {
    const { data } = await apiClient.patch<MemoryEntry>(
      `/npcs/${encodeURIComponent(npcId)}/memory/${encodeURIComponent(memoryId)}`,
      patch
    );
    return data;
  },

  async deleteMemory(npcId: string, memoryId: string): Promise<DeleteResponse> {
    const { data } = await apiClient.delete<DeleteResponse>(
      `/npcs/${encodeURIComponent(npcId)}/memory/${encodeURIComponent(memoryId)}`
    );
    return data;
  },

  async getRelationships(npcId: string): Promise<Relationship[]> {
    const { data } = await apiClient.get<Relationship[]>(
      `/npcs/${encodeURIComponent(npcId)}/relationships`
    );
    return data;
  },

  async addRelationship(npcId: string, payload: Relationship): Promise<Relationship> {
    const { data } = await apiClient.post<Relationship>(
      `/npcs/${encodeURIComponent(npcId)}/relationships`,
      payload
    );
    return data;
  },

  async updateRelationship(
    npcId: string,
    relationshipId: string,
    patch: RelationshipUpdate
  ): Promise<Relationship> {
    const { data } = await apiClient.patch<Relationship>(
      `/npcs/${encodeURIComponent(npcId)}/relationships/${encodeURIComponent(relationshipId)}`,
      patch
    );
    return data;
  },

  async deleteRelationship(npcId: string, relationshipId: string): Promise<DeleteResponse> {
    const { data } = await apiClient.delete<DeleteResponse>(
      `/npcs/${encodeURIComponent(npcId)}/relationships/${encodeURIComponent(relationshipId)}`
    );
    return data;
  },
};


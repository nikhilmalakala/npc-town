import { apiClient } from "./api";
import {
  ChatMessage,
  ConversationDetail,
  ConversationSettings,
  ConversationSummary,
  DeleteResponse,
  LLMStatusResponse,
  SendMessageResponse,
} from "../types/npc";

export const chatService = {
  async getStatus(): Promise<LLMStatusResponse> {
    const { data } = await apiClient.get<LLMStatusResponse>("/chat/status");
    return data;
  },

  async listConversations(npcId: string): Promise<ConversationSummary[]> {
    const { data } = await apiClient.get<ConversationSummary[]>(
      `/npcs/${encodeURIComponent(npcId)}/conversations`
    );
    return data;
  },

  async createConversation(
    npcId: string,
    payload?: { title?: string; settings?: Partial<ConversationSettings> }
  ): Promise<ConversationDetail> {
    const { data } = await apiClient.post<ConversationDetail>(
      `/npcs/${encodeURIComponent(npcId)}/conversations`,
      payload ?? {}
    );
    return data;
  },

  async getConversation(conversationId: string): Promise<ConversationDetail> {
    const { data } = await apiClient.get<ConversationDetail>(
      `/conversations/${encodeURIComponent(conversationId)}`
    );
    return data;
  },

  async updateConversation(
    conversationId: string,
    payload: { title?: string; settings?: Partial<ConversationSettings> }
  ): Promise<ConversationDetail> {
    const { data } = await apiClient.patch<ConversationDetail>(
      `/conversations/${encodeURIComponent(conversationId)}`,
      payload
    );
    return data;
  },

  async deleteConversation(conversationId: string): Promise<DeleteResponse> {
    const { data } = await apiClient.delete<DeleteResponse>(
      `/conversations/${encodeURIComponent(conversationId)}`
    );
    return data;
  },

  async getMessages(conversationId: string): Promise<ChatMessage[]> {
    const { data } = await apiClient.get<ChatMessage[]>(
      `/conversations/${encodeURIComponent(conversationId)}/messages`
    );
    return data;
  },

  async sendMessage(
    conversationId: string,
    payload: {
      content: string;
      player_id?: string;
      settings_override?: Partial<ConversationSettings>;
    }
  ): Promise<SendMessageResponse> {
    const { data } = await apiClient.post<SendMessageResponse>(
      `/conversations/${encodeURIComponent(conversationId)}/messages`,
      payload,
      { timeout: 60000 }
    );
    return data;
  },
};


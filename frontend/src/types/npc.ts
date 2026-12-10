export type CoreTraitKey =
  | "courage"
  | "intelligence"
  | "honesty"
  | "confidence"
  | "aggression"
  | "compassion"
  | "curiosity"
  | "patience"
  | "loyalty"
  | "ambition"
  | "selfishness"
  | "trustfulness"
  | "manipulativeness"
  | "humor"
  | "sociability";

export interface NPCIdentity {
  id: string;
  name: string;
  age: number;
  gender: string | null;
  species: string;
  role: string;
  background: string;
  backstory: string;
  character_description: string;
  childhood_upbringing: string;
  family_and_important_people: string;
  past_experiences: string;
  important_life_events: string;
  ambitions_and_motivations: string;
}

export interface PersonalityProfile {
  courage: number;
  intelligence: number;
  honesty: number;
  confidence: number;
  aggression: number;
  compassion: number;
  curiosity: number;
  patience: number;
  loyalty: number;
  ambition: number;
  selfishness: number;
  trustfulness: number;
  manipulativeness: number;
  humor: number;
  sociability: number;
  custom_traits: Record<string, number>;
  descriptive_labels: string[];
}

export interface PsychologyProfile {
  values: string[];
  beliefs: string[];
  motivations: string[];
  fears: string[];
  strengths: string[];
  weaknesses: string[];
  moral_alignment: string;
  decision_style: string;
  risk_tolerance: number;
  emotional_control: number;
}

export interface KnownFact {
  id: string;
  content: string;
  source: string | null;
  certainty: number;
  acquired_at: string | null;
}

export interface Skill {
  name: string;
  proficiency: number;
  category: string;
  description: string;
}

export interface Suspicion {
  id: string;
  subject: string;
  hypothesis: string;
  confidence: number;
  basis: string | null;
}

export interface UnknownInformation {
  id: string;
  topic: string;
  description: string;
  relevance: number;
}

export interface Secret {
  id: string;
  content: string;
  sensitivity: number;
  known_by: string[];
}

export interface DisclosureRule {
  id: string;
  target_topic: string;
  willingness: number;
  conditions: string[];
  allowed_recipients: string[];
  blocked_recipients: string[];
  notes: string;
}

export interface KnowledgeProfile {
  known_facts: KnownFact[];
  skills: Skill[];
  suspicions: Suspicion[];
  unknown_information: UnknownInformation[];
  secrets: Secret[];
  disclosure_rules: DisclosureRule[];
}

export interface BehaviourProfile {
  communication_style: string;
  conflict_response: string;
  deception_tendency: number;
  forgiveness_level: number;
  adaptability: number;
  goal_priority: string[];
}

export interface GoalItem {
  id: string;
  title: string;
  description: string;
  priority: number;
  progress: number;
  category: string;
}

export interface GoalsProfile {
  long_term: GoalItem[];
  short_term: GoalItem[];
  active_goals: GoalItem[];
  completed_goals: GoalItem[];
}

export type CustomAttributeType = "numeric" | "boolean" | "categorical" | "text";

export interface CustomAttribute {
  id: string;
  name: string;
  category: string;
  description: string;
  attribute_type: CustomAttributeType;
  value: number | boolean | string;
  min_value: number | null;
  max_value: number | null;
  options: string[];
}

export interface DynamicState {
  current_emotion: string;
  emotion_intensity: number;
  mood: string;
  health: number;
  energy: number;
  stress: number;
  current_activity: string;
  current_location: string;
}

export type DynamicStateUpdate = Partial<DynamicState>;

export type MemoryBucket =
  | "short_term"
  | "long_term"
  | "important_events"
  | "learned_information";

export interface MemoryEntry {
  id: string;
  summary: string;
  details: string;
  importance: number;
  emotional_valence: number;
  timestamp: string;
  involved_npc_ids: string[];
  location: string;
  tags: string[];
}

export interface MemoryStore {
  short_term: MemoryEntry[];
  long_term: MemoryEntry[];
  important_events: MemoryEntry[];
  learned_information: MemoryEntry[];
}

export interface MemoryAppendRequest {
  memory_type: MemoryBucket;
  entry: Omit<MemoryEntry, "id" | "timestamp"> & { id?: string; timestamp?: string };
}

export interface MemoryUpdate {
  memory_type?: MemoryBucket;
  summary?: string;
  details?: string;
  importance?: number;
  emotional_valence?: number;
  involved_npc_ids?: string[];
  location?: string;
  tags?: string[];
}

export interface Relationship {
  id: string;
  target_npc_id: string;
  relationship_type: string;
  trust: number;
  affection: number;
  hostility: number;
  loyalty: number;
  shared_experiences: string[];
  relevant_history: string[];
}

export type RelationshipUpdate = Partial<Omit<Relationship, "id" | "target_npc_id">>;

export interface NPCMetadata {
  created_at: string;
  last_updated: string;
  is_active: boolean;
}

export interface NPCCharacter {
  identity: NPCIdentity;
  personality: PersonalityProfile;
  psychology: PsychologyProfile;
  knowledge: KnowledgeProfile;
  behaviour: BehaviourProfile;
  goals: GoalsProfile;
  custom_attributes: CustomAttribute[];
  dynamic_state: DynamicState;
  memory: MemoryStore;
  relationships: Relationship[];
  metadata: NPCMetadata;
}

export interface NPCCreatePayload {
  identity: Omit<NPCIdentity, "id"> & { id?: string };
  personality: PersonalityProfile;
  psychology: PsychologyProfile;
  knowledge: KnowledgeProfile;
  behaviour: BehaviourProfile;
  goals: GoalsProfile;
  custom_attributes: CustomAttribute[];
  dynamic_state: DynamicState;
  memory: MemoryStore;
  relationships: Relationship[];
  metadata?: Partial<NPCMetadata>;
}

export type NPCUpdatePayload = NPCCreatePayload;

export interface HealthResponse {
  status: string;
  service: string;
  version: string;
}

export interface DeleteResponse {
  detail: string;
  id: string;
}

export type SenderType = "player" | "npc" | "system";
export type ResponseLengthOption = "concise" | "balanced" | "detailed";
export type MemoryUsageOption = "off" | "minimal" | "balanced" | "deep";
export type CharacterConsistencyOption = "flexible" | "balanced" | "strict";

export interface ConversationSettings {
  creativity: number;
  response_length: ResponseLengthOption;
  memory_usage: MemoryUsageOption;
  character_consistency: CharacterConsistencyOption;
}

export interface ConversationSummary {
  id: string;
  npc_id: string;
  title: string;
  settings: ConversationSettings;
  created_at: string;
  updated_at: string;
  message_count: number;
}

export interface DecisionSummary {
  tone: string;
  behavioral_stance: string;
  knowledge_used: string[];
  knowledge_withheld: string[];
  uncertainty_acknowledged: boolean;
  goals_considered: string[];
  emotional_shift: Record<string, unknown>;
}

export interface CharacterContextSnapshot {
  npc_id: string;
  npc_name: string;
  personality_attributes_used: Record<string, unknown>;
  custom_attributes_used: Array<Record<string, unknown>>;
  relevant_knowledge: Record<string, unknown>;
  relevant_memories: Array<Record<string, unknown>>;
  current_emotional_state: Record<string, unknown>;
  relevant_relationships: Array<Record<string, unknown>>;
  influencing_goals: Array<Record<string, unknown>>;
  generation_settings: Record<string, unknown>;
  decision_summary: DecisionSummary;
}

export interface ChatMessage {
  id: string;
  conversation_id: string;
  sender_type: SenderType;
  content: string;
  timestamp: string;
  metadata: {
    context_inspector?: CharacterContextSnapshot;
    provider?: string;
    model?: string;
    [key: string]: unknown;
  };
}

export interface ConversationDetail extends ConversationSummary {
  messages: ChatMessage[];
}

export interface SendMessageResponse {
  conversation_id: string;
  player_message: ChatMessage;
  npc_message: ChatMessage;
  context_inspector: CharacterContextSnapshot;
  memory_stored: Record<string, unknown> | null;
  generated_at: string;
}

export interface LLMStatusResponse {
  configured: boolean;
  provider: string | null;
  model: string | null;
  base_url_configured: boolean;
  detail: string;
}


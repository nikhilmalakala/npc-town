import { NPCCharacter, NPCCreatePayload, PersonalityProfile } from "../types/npc";

export function createDefaultPersonality(): PersonalityProfile {
  return {
    courage: 50,
    intelligence: 50,
    honesty: 50,
    confidence: 50,
    aggression: 50,
    compassion: 50,
    curiosity: 50,
    patience: 50,
    loyalty: 50,
    ambition: 50,
    selfishness: 50,
    trustfulness: 50,
    manipulativeness: 50,
    humor: 50,
    sociability: 50,
    custom_traits: {},
    descriptive_labels: [],
  };
}

export function createDefaultNPCPayload(): NPCCreatePayload {
  return {
    identity: {
      name: "",
      age: 25,
      gender: null,
      species: "",
      role: "",
      background: "",
      backstory: "",
      character_description: "",
      childhood_upbringing: "",
      family_and_important_people: "",
      past_experiences: "",
      important_life_events: "",
      ambitions_and_motivations: "",
    },
    personality: createDefaultPersonality(),
    psychology: {
      values: [],
      beliefs: [],
      motivations: [],
      fears: [],
      strengths: [],
      weaknesses: [],
      moral_alignment: "",
      decision_style: "",
      risk_tolerance: 50,
      emotional_control: 50,
    },
    knowledge: {
      known_facts: [],
      skills: [],
      suspicions: [],
      unknown_information: [],
      secrets: [],
      disclosure_rules: [],
    },
    behaviour: {
      communication_style: "",
      conflict_response: "",
      deception_tendency: 50,
      forgiveness_level: 50,
      adaptability: 50,
      goal_priority: [],
    },
    goals: {
      long_term: [],
      short_term: [],
      active_goals: [],
      completed_goals: [],
    },
    custom_attributes: [],
    dynamic_state: {
      current_emotion: "neutral",
      emotion_intensity: 0,
      mood: "neutral",
      health: 100,
      energy: 100,
      stress: 0,
      current_activity: "",
      current_location: "",
    },
    memory: {
      short_term: [],
      long_term: [],
      important_events: [],
      learned_information: [],
    },
    relationships: [],
    metadata: {
      is_active: true,
    },
  };
}

export function npcToPayload(npc: NPCCharacter): NPCCreatePayload {
  return {
    identity: { ...npc.identity },
    personality: {
      ...npc.personality,
      custom_traits: { ...npc.personality.custom_traits },
      descriptive_labels: [...npc.personality.descriptive_labels],
    },
    psychology: {
      ...npc.psychology,
      values: [...npc.psychology.values],
      beliefs: [...npc.psychology.beliefs],
      motivations: [...npc.psychology.motivations],
      fears: [...npc.psychology.fears],
      strengths: [...npc.psychology.strengths],
      weaknesses: [...npc.psychology.weaknesses],
    },
    knowledge: {
      known_facts: npc.knowledge.known_facts.map((item) => ({ ...item })),
      skills: npc.knowledge.skills.map((item) => ({ ...item })),
      suspicions: npc.knowledge.suspicions.map((item) => ({ ...item })),
      unknown_information: npc.knowledge.unknown_information.map((item) => ({ ...item })),
      secrets: npc.knowledge.secrets.map((item) => ({ ...item, known_by: [...item.known_by] })),
      disclosure_rules: npc.knowledge.disclosure_rules.map((item) => ({
        ...item,
        conditions: [...item.conditions],
        allowed_recipients: [...item.allowed_recipients],
        blocked_recipients: [...item.blocked_recipients],
      })),
    },
    behaviour: {
      ...npc.behaviour,
      goal_priority: [...npc.behaviour.goal_priority],
    },
    goals: {
      long_term: npc.goals.long_term.map((g) => ({ ...g })),
      short_term: npc.goals.short_term.map((g) => ({ ...g })),
      active_goals: npc.goals.active_goals.map((g) => ({ ...g })),
      completed_goals: npc.goals.completed_goals.map((g) => ({ ...g })),
    },
    custom_attributes: npc.custom_attributes.map((attr) => ({
      ...attr,
      options: [...attr.options],
    })),
    dynamic_state: { ...npc.dynamic_state },
    memory: {
      short_term: npc.memory.short_term.map((m) => ({
        ...m,
        involved_npc_ids: [...m.involved_npc_ids],
        tags: [...m.tags],
      })),
      long_term: npc.memory.long_term.map((m) => ({
        ...m,
        involved_npc_ids: [...m.involved_npc_ids],
        tags: [...m.tags],
      })),
      important_events: npc.memory.important_events.map((m) => ({
        ...m,
        involved_npc_ids: [...m.involved_npc_ids],
        tags: [...m.tags],
      })),
      learned_information: npc.memory.learned_information.map((m) => ({
        ...m,
        involved_npc_ids: [...m.involved_npc_ids],
        tags: [...m.tags],
      })),
    },
    relationships: npc.relationships.map((r) => ({
      ...r,
      shared_experiences: [...r.shared_experiences],
      relevant_history: [...r.relevant_history],
    })),
    metadata: { ...npc.metadata },
  };
}


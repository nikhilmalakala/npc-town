import { CoreTraitKey, CustomAttribute } from "../types/npc";

export interface CoreTraitMeta {
  key: CoreTraitKey;
  label: string;
  description: string;
}

export const CORE_PERSONALITY_TRAIT_META: CoreTraitMeta[] = [
  {
    key: "courage",
    label: "Courage",
    description: "Willingness to confront danger, uncertainty, or opposition.",
  },
  {
    key: "intelligence",
    label: "Intelligence",
    description: "Ability to understand information, reason abstractly, and solve problems.",
  },
  {
    key: "honesty",
    label: "Honesty",
    description: "Inclination toward truthfulness and transparent dealings.",
  },
  {
    key: "confidence",
    label: "Confidence",
    description: "Self-assurance in judgment, capability, and social presence.",
  },
  {
    key: "aggression",
    label: "Aggression",
    description: "Propensity for forceful confrontation or hostile escalation.",
  },
  {
    key: "compassion",
    label: "Compassion",
    description: "Sensitivity to the suffering or welfare of others.",
  },
  {
    key: "curiosity",
    label: "Curiosity",
    description: "Drive to explore unfamiliar concepts, places, or motives.",
  },
  {
    key: "patience",
    label: "Patience",
    description: "Tolerance for delay, repetition, and slow outcomes.",
  },
  {
    key: "loyalty",
    label: "Loyalty",
    description: "Commitment to allies, factions, or personal promises.",
  },
  {
    key: "ambition",
    label: "Ambition",
    description: "Intensity of desire for achievement, status, or expansion.",
  },
  {
    key: "selfishness",
    label: "Selfishness",
    description: "Prioritization of personal gain over collective interests.",
  },
  {
    key: "trustfulness",
    label: "Trustfulness",
    description: "Readiness to rely on others without prior verification.",
  },
  {
    key: "manipulativeness",
    label: "Manipulativeness",
    description: "Tendency to steer or exploit others indirectly for advantage.",
  },
  {
    key: "humor",
    label: "Humor",
    description: "Frequency and appreciation of wit, levity, or irony.",
  },
  {
    key: "sociability",
    label: "Sociability",
    description: "Comfort and energy gained from frequent social interaction.",
  },
];

export interface StarterAttributeTemplate {
  name: string;
  category: "personality" | "emotional" | "social" | "physical" | "fortune";
  description: string;
  attribute_type: "numeric" | "boolean" | "categorical" | "text";
  default_value: number | boolean | string;
  min_value: number | null;
  max_value: number | null;
  options?: string[];
}

export const STARTER_ATTRIBUTE_CATEGORIES = [
  "personality",
  "emotional",
  "social",
  "physical",
  "fortune",
] as const;

export const STARTER_ATTRIBUTE_CATALOG: StarterAttributeTemplate[] = [
  // Personality
  {
    name: "Intelligence",
    category: "personality",
    description: "Ability to understand information and solve complex problems.",
    attribute_type: "numeric",
    default_value: 50,
    min_value: 0,
    max_value: 100,
  },
  {
    name: "Stupidity",
    category: "personality",
    description: "A separate configurable characteristic representing foolish or short-sighted tendencies, not automatically calculated as the inverse of intelligence.",
    attribute_type: "numeric",
    default_value: 15,
    min_value: 0,
    max_value: 100,
  },
  {
    name: "Wisdom",
    category: "personality",
    description: "Soundness of judgment rooted in lived experience and perspective.",
    attribute_type: "numeric",
    default_value: 50,
    min_value: 0,
    max_value: 100,
  },
  {
    name: "Creativity",
    category: "personality",
    description: "Capacity to generate novel ideas, tactics, or artistic solutions.",
    attribute_type: "numeric",
    default_value: 50,
    min_value: 0,
    max_value: 100,
  },
  {
    name: "Confidence",
    category: "personality",
    description: "Degree of conviction in personal decisions and presence.",
    attribute_type: "numeric",
    default_value: 50,
    min_value: 0,
    max_value: 100,
  },
  {
    name: "Courage",
    category: "personality",
    description: "Steadfastness when facing high-stakes threats or adversity.",
    attribute_type: "numeric",
    default_value: 50,
    min_value: 0,
    max_value: 100,
  },
  {
    name: "Patience",
    category: "personality",
    description: "Capacity to wait calmly and tolerate friction without snapping.",
    attribute_type: "numeric",
    default_value: 50,
    min_value: 0,
    max_value: 100,
  },
  {
    name: "Honesty",
    category: "personality",
    description: "Commitment to factual candor rather than omission or fabrication.",
    attribute_type: "numeric",
    default_value: 50,
    min_value: 0,
    max_value: 100,
  },
  {
    name: "Aggression",
    category: "personality",
    description: "Baseline readiness to escalate disputes into confrontation.",
    attribute_type: "numeric",
    default_value: 25,
    min_value: 0,
    max_value: 100,
  },
  {
    name: "Kindness",
    category: "personality",
    description: "Habitual warmth, generosity, and goodwill toward others.",
    attribute_type: "numeric",
    default_value: 50,
    min_value: 0,
    max_value: 100,
  },

  // Emotional
  {
    name: "Anger",
    category: "emotional",
    description: "How easily the character becomes angry and how intensely anger affects behaviour.",
    attribute_type: "numeric",
    default_value: 20,
    min_value: 0,
    max_value: 100,
  },
  {
    name: "Love",
    category: "emotional",
    description: "Ability and tendency to form deep emotional attachments.",
    attribute_type: "numeric",
    default_value: 50,
    min_value: 0,
    max_value: 100,
  },
  {
    name: "Happiness",
    category: "emotional",
    description: "Baseline disposition toward contentment and positive affect.",
    attribute_type: "numeric",
    default_value: 50,
    min_value: 0,
    max_value: 100,
  },
  {
    name: "Sadness",
    category: "emotional",
    description: "Susceptibility to melancholy, grief, or lingering discouragement.",
    attribute_type: "numeric",
    default_value: 20,
    min_value: 0,
    max_value: 100,
  },
  {
    name: "Fear",
    category: "emotional",
    description: "Sensitivity to perceived danger, loss, or threat triggers.",
    attribute_type: "numeric",
    default_value: 25,
    min_value: 0,
    max_value: 100,
  },
  {
    name: "Jealousy",
    category: "emotional",
    description: "Tendency to resent rivals or fear losing status and affection.",
    attribute_type: "numeric",
    default_value: 20,
    min_value: 0,
    max_value: 100,
  },
  {
    name: "Compassion",
    category: "emotional",
    description: "Emotional resonance with another character's hardship.",
    attribute_type: "numeric",
    default_value: 50,
    min_value: 0,
    max_value: 100,
  },
  {
    name: "Emotional Stability",
    category: "emotional",
    description: "Resistance to rapid mood swings under pressure.",
    attribute_type: "numeric",
    default_value: 60,
    min_value: 0,
    max_value: 100,
  },

  // Social
  {
    name: "Loyalty",
    category: "social",
    description: "Steadfastness toward bonded individuals or organizations.",
    attribute_type: "numeric",
    default_value: 50,
    min_value: 0,
    max_value: 100,
  },
  {
    name: "Trust",
    category: "social",
    description: "Willingness to share vulnerability or rely on social peers.",
    attribute_type: "numeric",
    default_value: 45,
    min_value: 0,
    max_value: 100,
  },
  {
    name: "Affection",
    category: "social",
    description: "Outward warmth expressed in interpersonal interactions.",
    attribute_type: "numeric",
    default_value: 50,
    min_value: 0,
    max_value: 100,
  },
  {
    name: "Friendship",
    category: "social",
    description: "Aptitude for building and maintaining reciprocal friendships.",
    attribute_type: "numeric",
    default_value: 50,
    min_value: 0,
    max_value: 100,
  },
  {
    name: "Sociability",
    category: "social",
    description: "Preference for group settings and frequent conversation.",
    attribute_type: "numeric",
    default_value: 50,
    min_value: 0,
    max_value: 100,
  },
  {
    name: "Manipulation",
    category: "social",
    description: "Skill and willingness to influence peers through leverage or framing.",
    attribute_type: "numeric",
    default_value: 30,
    min_value: 0,
    max_value: 100,
  },

  // Physical
  {
    name: "Strength",
    category: "physical",
    description: "Raw physical power and load-bearing capability.",
    attribute_type: "numeric",
    default_value: 50,
    min_value: 0,
    max_value: 100,
  },
  {
    name: "Speed",
    category: "physical",
    description: "Movement velocity and physical reaction quickness.",
    attribute_type: "numeric",
    default_value: 50,
    min_value: 0,
    max_value: 100,
  },
  {
    name: "Stamina",
    category: "physical",
    description: "Capacity to sustain intense exertion over time.",
    attribute_type: "numeric",
    default_value: 50,
    min_value: 0,
    max_value: 100,
  },
  {
    name: "Endurance",
    category: "physical",
    description: "Resilience against fatigue, harsh environments, and injury.",
    attribute_type: "numeric",
    default_value: 50,
    min_value: 0,
    max_value: 100,
  },

  // Fortune
  {
    name: "Luck",
    category: "fortune",
    description: "Modifier affecting probability-based events and fortunate coincidences.",
    attribute_type: "numeric",
    default_value: 0,
    min_value: -50,
    max_value: 50,
  },
  {
    name: "Intuition",
    category: "fortune",
    description: "Uncanny ability to sense hidden patterns or impending shifts.",
    attribute_type: "numeric",
    default_value: 50,
    min_value: 0,
    max_value: 100,
  },
  {
    name: "Risk-Taking",
    category: "fortune",
    description: "Affinity for high-variance wagers and bold gambits.",
    attribute_type: "numeric",
    default_value: 45,
    min_value: 0,
    max_value: 100,
  },
];

export function instantiateStarterAttribute(template: StarterAttributeTemplate): CustomAttribute {
  return {
    id: crypto.randomUUID(),
    name: template.name,
    category: template.category,
    description: template.description,
    attribute_type: template.attribute_type,
    value: template.default_value,
    min_value: template.min_value,
    max_value: template.max_value,
    options: template.options ? [...template.options] : [],
  };
}


import { CoreTraitKey, PersonalityProfile } from "../types/npc";
import { CORE_PERSONALITY_TRAIT_META } from "../data/attributeCatalog";

export function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSeconds < 60) return "just now";
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return formatTimestamp(iso);
}

export function getTopPersonalityTraits(
  personality: PersonalityProfile,
  count = 3
): Array<{ key: CoreTraitKey; label: string; value: number }> {
  return CORE_PERSONALITY_TRAIT_META.map((meta) => ({
    key: meta.key,
    label: meta.label,
    value: personality[meta.key],
  }))
    .sort((a, b) => b.value - a.value)
    .slice(0, count);
}

export function extractApiErrorMessage(err: unknown): string {
  if (typeof err === "object" && err !== null) {
    const maybeAxios = err as {
      response?: {
        status?: number;
        data?: {
          detail?: string | Array<{ loc?: Array<string | number>; msg?: string }>;
        };
      };
      message?: string;
    };
    const detail = maybeAxios.response?.data?.detail;
    if (typeof detail === "string") {
      return detail;
    }
    if (Array.isArray(detail) && detail.length > 0) {
      return detail
        .map((item) => {
          const path = item.loc ? item.loc.join(".") : "field";
          return `${path}: ${item.msg ?? "Invalid value"}`;
        })
        .join("; ");
    }
    if (maybeAxios.message) {
      return maybeAxios.message;
    }
  }
  return "An unexpected error occurred while communicating with the backend.";
}


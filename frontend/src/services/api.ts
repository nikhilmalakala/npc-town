import axios from "axios";

const STORAGE_KEY = "npc_engine_api_base_url";

export function getConfiguredApiBaseUrl(): string {
  const stored = typeof window !== "undefined" ? window.localStorage.getItem(STORAGE_KEY) : null;
  if (stored && stored.trim()) {
    return stored.trim().replace(/\/+$/, "");
  }
  const envUrl = import.meta.env.VITE_API_BASE_URL as string | undefined;
  return (envUrl && envUrl.trim() ? envUrl.trim() : "http://localhost:8000").replace(/\/+$/, "");
}

export function setConfiguredApiBaseUrl(url: string): void {
  const normalized = url.trim().replace(/\/+$/, "");
  if (typeof window !== "undefined") {
    if (normalized) {
      window.localStorage.setItem(STORAGE_KEY, normalized);
    } else {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  }
  apiClient.defaults.baseURL = getConfiguredApiBaseUrl();
}

export const apiClient = axios.create({
  baseURL: getConfiguredApiBaseUrl(),
  timeout: 10000,
  headers: {
    "Content-Type": "application/json",
  },
});


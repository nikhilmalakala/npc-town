import { useCallback, useEffect, useState } from "react";
import { npcService } from "../services/npcService";
import { HealthResponse } from "../types/npc";
import { extractApiErrorMessage } from "../utils/formatters";

export type ConnectionState = "checking" | "connected" | "disconnected";

export function useBackendHealth(pollIntervalMs = 20000) {
  const [status, setStatus] = useState<ConnectionState>("checking");
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastChecked, setLastChecked] = useState<Date | null>(null);

  const checkNow = useCallback(async () => {
    try {
      const data = await npcService.checkHealth();
      setHealth(data);
      setStatus("connected");
      setError(null);
      setLastChecked(new Date());
      return true;
    } catch (err) {
      setHealth(null);
      setStatus("disconnected");
      setError(extractApiErrorMessage(err));
      setLastChecked(new Date());
      return false;
    }
  }, []);

  useEffect(() => {
    void checkNow();
    const timer = window.setInterval(() => {
      void checkNow();
    }, pollIntervalMs);
    return () => window.clearInterval(timer);
  }, [checkNow, pollIntervalMs]);

  return { status, health, error, lastChecked, checkNow };
}


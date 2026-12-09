"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { STORAGE_KEYS } from "@/lib/config";

/**
 * Countdown timer based on real timestamps (Date.now()).
 * Survives screen lock — every tick we recompute remaining seconds from a
 * stored end timestamp, instead of relying on setInterval drift.
 *
 * Modes:
 *   - 15-minute reminder
 *   - 5-minute "vaso" timer
 *
 * The end timestamp is persisted to localStorage so a killed/reopened tab
 * continues the countdown.
 */
export function usePersistentCountdown(storageKey: string) {
  const [endAt, setEndAt] = useState<number | null>(null);
  const [remainingMs, setRemainingMs] = useState(0);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Load end timestamp from storage on mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = window.localStorage.getItem(storageKey);
    if (raw) {
      const n = Number(raw);
      if (!Number.isNaN(n) && n > Date.now()) {
        setEndAt(n);
      } else if (!Number.isNaN(n)) {
        // expired — clear
        window.localStorage.removeItem(storageKey);
      }
    }
  }, [storageKey]);

  const compute = useCallback(() => {
    if (endAt == null) {
      setRemainingMs(0);
      return false;
    }
    const ms = endAt - Date.now();
    setRemainingMs(Math.max(0, ms));
    return ms <= 0;
  }, [endAt]);

  useEffect(() => {
    if (endAt == null) {
      setRemainingMs(0);
      if (tickRef.current) {
        clearInterval(tickRef.current);
        tickRef.current = null;
      }
      return;
    }
    compute();
    tickRef.current = setInterval(() => {
      const expired = compute();
      if (expired) {
        if (tickRef.current) clearInterval(tickRef.current);
        tickRef.current = null;
        setEndAt(null);
        if (typeof window !== "undefined") {
          window.localStorage.removeItem(storageKey);
        }
      }
    }, 250);
    return () => {
      if (tickRef.current) clearInterval(tickRef.current);
      tickRef.current = null;
    };
  }, [endAt, compute, storageKey]);

  const start = useCallback(
    (minutes: number) => {
      const end = Date.now() + minutes * 60 * 1000;
      setEndAt(end);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(storageKey, String(end));
      }
    },
    [storageKey]
  );

  const cancel = useCallback(() => {
    setEndAt(null);
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(storageKey);
    }
  }, [storageKey]);

  const isRunning = endAt != null;
  return { remainingMs, start, cancel, isRunning };
}

export function formatMs(ms: number): string {
  const totalSec = Math.ceil(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

// Convenience storage keys for the two timers
export const TIMER_KEYS = {
  reminder15: STORAGE_KEYS.protocolReminder15,
  vaso: STORAGE_KEYS.timerVaso,
};

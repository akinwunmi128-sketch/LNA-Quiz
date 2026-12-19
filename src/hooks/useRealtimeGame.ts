"use client";
import { useEffect, useRef } from "react";
import { useGameStore } from "@/stores/useGameStore";
import type { GameEvent } from "@/types/events";
import { computeClockOffset } from "@/lib/time/clockSync";
import { isDemoMode, readDemoSnapshot } from "@/lib/demo/localSyncAdapter";
import { DEMO_COMPETITION_ID } from "@/lib/demo/mode";

type PresenceState = { role: "participant" | "audience" | "quizmaster" | "admin" | "stage"; userId: string; joinedAt: number };

/**
 * Live sync hook (backend-adapter boundary).
 *
 * - Frontend Demo Mode (NEXT_PUBLIC_CONVEX_URL unset): hydrates local demo state.
 *   Cross-tab sync is handled by `useDemoSync()` via BroadcastChannel/localStorage.
 * - Convex mode (NEXT_PUBLIC_CONVEX_URL set): subscribe via Convex reactive queries
 *   in `useQuizBackend()` / Convex providers. This hook keeps only clock alignment
 *   and connection status semantics for the UI.
 */
export function useRealtimeGame(competitionId?: string | null, presence?: { role: PresenceState["role"]; userId: string }) {
  const applyEvent = useGameStore((s) => s.applyEvent);
  const setConnectionStatus = useGameStore((s) => s.setConnectionStatus);
  const setClockOffset = useGameStore((s) => s.setClockOffset);
  const setCompetitionId = useGameStore((s) => s.setCompetitionId);
  const lastVersionRef = useRef(0);

  useEffect(() => {
    if (competitionId) setCompetitionId(competitionId);
    else if (isDemoMode()) setCompetitionId(DEMO_COMPETITION_ID);
  }, [competitionId, setCompetitionId]);

  useEffect(() => {
    if (isDemoMode()) {
      const snap = readDemoSnapshot();
      useGameStore.getState().hydrateDemoSnapshot(snap);
      setCompetitionId(competitionId ?? DEMO_COMPETITION_ID);
      setClockOffset(0, 0);
      setConnectionStatus("live");
      return;
    }

    if (!competitionId) return;
    let cancelled = false;

    const syncClock = async () => {
      const samples: Array<{ t0: number; t1: number; t2: number }> = [];
      for (let i = 0; i < 3; i++) {
        const t0 = Date.now();
        try {
          const res = await fetch("/api/time", { cache: "no-store" });
          const t2 = Date.now();
          const data = await res.json();
          const t1 = typeof data.serverTs === "number" ? data.serverTs : Date.parse(data.serverTs);
          if (!Number.isNaN(t1)) samples.push({ t0, t1, t2 });
        } catch {
          // ignore; Convex mode can also provide server time via query/action.
        }
      }
      if (!cancelled && samples.length) {
        const { offsetMs, rttMs } = computeClockOffset(samples);
        setClockOffset(offsetMs, rttMs);
      }
    };

    // In Convex mode the authoritative state arrives via reactive queries
    // (useQuizBackend / Convex useQuery). We mark the connection live here so
    // UI state is consistent once the provider is mounted.
    setConnectionStatus("live");
    void syncClock();
    const clockId = setInterval(syncClock, 60000);

    // Presence is tracked via Convex mutation/query in Convex mode (see handoff).
    void presence;
    void applyEvent;
    void lastVersionRef;

    return () => {
      cancelled = true;
      clearInterval(clockId);
      setConnectionStatus("offline");
    };
  }, [competitionId, presence?.role, presence?.userId, applyEvent, setConnectionStatus, setClockOffset, setCompetitionId]);
}

// Re-export type for existing imports.
export type { GameEvent };

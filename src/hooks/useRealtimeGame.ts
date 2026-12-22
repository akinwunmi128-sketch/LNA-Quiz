"use client";
import { useEffect } from "react";
import { useGameStore } from "@/stores/useGameStore";
import type { GameEvent } from "@/types/events";

import { isDemoMode, readDemoSnapshot } from "@/lib/demo/localSyncAdapter";
import { DEMO_COMPETITION_ID } from "@/lib/demo/mode";

type PresenceState = {
  role: "participant" | "audience" | "quizmaster" | "admin" | "stage";
  userId: string;
  joinedAt: number;
};

// BoundPage owns authenticated state and server clock alignment.
export function useRealtimeGame(
  competitionId?: string | null,
  presence?: { role: PresenceState["role"]; userId: string },
) {
  void presence;
  const setConnectionStatus = useGameStore((s) => s.setConnectionStatus);
  const setClockOffset = useGameStore((s) => s.setClockOffset);
  const setCompetitionId = useGameStore((s) => s.setCompetitionId);

  useEffect(() => {
    if (!isDemoMode()) return;
    useGameStore.getState().hydrateDemoSnapshot(readDemoSnapshot());
    setCompetitionId(competitionId ?? DEMO_COMPETITION_ID);
    setClockOffset(0, 0);
    setConnectionStatus("live");
  }, [competitionId, setCompetitionId, setConnectionStatus, setClockOffset]);
}
export type { GameEvent };

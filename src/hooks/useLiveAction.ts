"use client";
import { useEvent } from "@/components/live/context";
import { useCallback } from "react";
import {
  isDemoMode,
  publishDemoAction,
  type DemoAction,
} from "@/lib/demo/localSyncAdapter";

export type LiveAction = DemoAction | "QR_MODAL_TOGGLED";

export function useLiveAction() {
  const live = useEvent();

  return useCallback(
    async (
      action: LiveAction,
      payload: Record<string, unknown> = {},
      actorRole: "admin" | "quizmaster" | "system" = "quizmaster",
    ) => {
      if (isDemoMode()) {
        const demoAction =
          action === "QR_MODAL_TOGGLED" ? "QR_TOGGLED" : action;
        return publishDemoAction(demoAction, payload, actorRole);
      }

      return live?.dispatch(action, payload);
    },
    [live],
  );
}

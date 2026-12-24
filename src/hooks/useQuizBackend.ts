"use client";

import { useCallback, useEffect, useMemo } from "react";
import { makeFunctionReference } from "convex/server";
import { useMutation, useQuery } from "convex/react";
import { isConvexConfigured, isDemoMode } from "@/lib/demo/mode";
import { DEMO_COMPETITION_ID } from "@/lib/demo/mode";
import {
  publishDemoAction,
  readDemoSnapshot,
  submitDemoAnswer,
  type DemoAction,
} from "@/lib/demo/localSyncAdapter";
import { useGameStore } from "@/stores/useGameStore";
import type {
  GameState,
  LeaderboardEntry,
  ParticipantProfile,
  Question,
  Session,
  SubmissionTracker,
  SystemControls,
} from "@/types/domain";
import type { IntroVisibleFields, ThemeName } from "@/types/convexSchema";

/**
 * Unified frontend backend hook.
 *
 * - NEXT_PUBLIC_CONVEX_URL missing/empty  => Frontend Demo Mode (localSyncAdapter)
 * - NEXT_PUBLIC_CONVEX_URL present        => Convex useQuery/useMutation bindings
 *
 * UI components should consume this hook (or useLiveAction/useRealtimeGame) rather
 * than importing Convex clients directly.
 */

// Convex function references (names must match CONVEX_BACKEND_HANDOFF.md).
const api = {
  game: {
    getLiveState: makeFunctionReference<"query">("game:getLiveState"),
    listSessions: makeFunctionReference<"query">("game:listSessions"),
    listQuestions: makeFunctionReference<"query">("game:listQuestions"),
    listParticipants: makeFunctionReference<"query">("game:listParticipants"),
    getLeaderboard: makeFunctionReference<"query">("game:getLeaderboard"),
    getCompetitorTracker: makeFunctionReference<"query">("game:getCompetitorTracker"),
  },
  control: {
    dispatchAction: makeFunctionReference<"mutation">("control:dispatchAction"),
  },
  submissions: {
    submitAnswer: makeFunctionReference<"mutation">("submissions:submitAnswer"),
  },
} as const;

export type BackendMode = "demo" | "convex";

export type LiveAction =
  | "PUSH_QUESTION"
  | "START_TIMER"
  | "STOP_TIMER_REVEAL"
  | "NEXT_QUESTION"
  | "KILL_SWITCH_UPDATED"
  | "INTRO_FIELDS_UPDATED"
  | "THEME_CHANGED"
  | "QR_TOGGLED"
  | "QR_MODAL_TOGGLED"
  | "STAGE_LEADERBOARD_TOGGLED"
  | "STAGE_ANIMATION"
  | "SET_PHASE"
  | "ROUND_60_SELF_PACE_UPDATED"
  | "SIMULATE_ALL_ANSWERED";

export interface QuizBackend {
  mode: BackendMode;
  competitionId: string;
  gameState: GameState | null;
  systemControls: SystemControls | null;
  activeSession: Session | null;
  activeQuestion: Question | null;
  sessions: Session[];
  questions: Question[];
  participants: ParticipantProfile[];
  leaderboard: LeaderboardEntry[];
  tracker: SubmissionTracker | null;
  audienceCount: number;
  theme: ThemeName;
  dispatchAction: (
    action: LiveAction,
    payload?: Record<string, unknown>,
    actorRole?: "admin" | "quizmaster" | "system",
  ) => Promise<unknown>;
  submitAnswer: (input: {
    competitionId?: string;
    sessionId?: string | null;
    questionId: string;
    participantId?: string;
    answer: string;
    responseTimeMs?: number;
    source: "participant" | "audience_play_along";
    localId?: string;
  }) => Promise<unknown>;
}

function useDemoBackend(competitionId: string): QuizBackend {
  const store = useGameStore();

  useEffect(() => {
    store.setCompetitionId(competitionId);
    if (!store.gameState) {
      store.hydrateDemoSnapshot(readDemoSnapshot());
    }
  }, [competitionId, store]);

  const dispatchAction = useCallback(
    async (
      action: LiveAction,
      payload: Record<string, unknown> = {},
      actorRole: "admin" | "quizmaster" | "system" = "quizmaster",
    ) => {
      const demoAction = (action === "QR_MODAL_TOGGLED" ? "QR_TOGGLED" : action) as DemoAction;
      return publishDemoAction(demoAction, { ...payload, competitionId }, actorRole);
    },
    [competitionId],
  );

  const submitAnswer = useCallback(async (input: Parameters<QuizBackend["submitAnswer"]>[0]) => {
    return submitDemoAnswer({
      questionId: input.questionId,
      answer: input.answer,
      source: input.source,
      competitionId: input.competitionId ?? competitionId,
      localId: input.localId,
      responseTimeMs: input.responseTimeMs,
    });
  }, [competitionId]);

  return useMemo(
    () => ({
      mode: "demo" as const,
      competitionId,
      gameState: store.gameState,
      systemControls: store.systemControls,
      activeSession: store.activeSession,
      activeQuestion: store.activeQuestion,
      sessions: store.demoSessions,
      questions: store.demoQuestions,
      participants: store.demoParticipants,
      leaderboard: store.demoLeaderboard,
      tracker: store.tracker,
      audienceCount: store.demoAudienceCount,
      theme: store.theme,
      dispatchAction,
      submitAnswer,
    }),
    [
      competitionId,
      store.gameState,
      store.systemControls,
      store.activeSession,
      store.activeQuestion,
      store.demoSessions,
      store.demoQuestions,
      store.demoParticipants,
      store.demoLeaderboard,
      store.tracker,
      store.demoAudienceCount,
      store.theme,
      dispatchAction,
      submitAnswer,
    ],
  );
}

function useConvexBackend(competitionId: string): QuizBackend {
  const live = useQuery(api.game.getLiveState as never, { competitionId } as never) as
    | {
        gameState: GameState | null;
        systemControls: SystemControls | null;
        activeSession: Session | null;
        activeQuestion: Question | null;
        theme?: ThemeName;
        audienceCount?: number;
      }
    | undefined;
  const sessions = (useQuery(api.game.listSessions as never, { competitionId } as never) as Session[] | undefined) ?? [];
  const questions = (useQuery(api.game.listQuestions as never, { competitionId } as never) as Question[] | undefined) ?? [];
  const participants = (useQuery(api.game.listParticipants as never, { competitionId } as never) as ParticipantProfile[] | undefined) ?? [];
  const leaderboard = (useQuery(api.game.getLeaderboard as never, { competitionId } as never) as LeaderboardEntry[] | undefined) ?? [];
  const tracker = (useQuery(api.game.getCompetitorTracker as never, { competitionId } as never) as SubmissionTracker | null | undefined) ?? null;

  const dispatch = useMutation(api.control.dispatchAction as never) as unknown as (args: Record<string, unknown>) => Promise<unknown>;
  const submit = useMutation(api.submissions.submitAnswer as never) as unknown as (args: Record<string, unknown>) => Promise<unknown>;

  const dispatchAction = useCallback(
    async (action: LiveAction, payload: Record<string, unknown> = {}, actorRole: "admin" | "quizmaster" | "system" = "quizmaster") => {
      // Server must enforce role permissions, state_version precedence, and UTC timer authority.
      return dispatch({
        competitionId,
        action,
        payload,
        actorRole,
        expectedStateVersion: useGameStore.getState().gameState?.stateVersion ?? 0,
      });
    },
    [competitionId, dispatch],
  );

  const submitAnswer = useCallback(
    async (input: Parameters<QuizBackend["submitAnswer"]>[0]) => {
      // Server must grade, persist, and return competitor tracker (X/Y). Never trust client correctness.
      return submit({
        ...input,
        competitionId: input.competitionId ?? competitionId,
      });
    },
    [competitionId, submit],
  );

  // Mirror Convex live state into the existing Zustand store so current screens keep working.
  useEffect(() => {
    if (!live?.gameState || !live?.systemControls) return;
    useGameStore.getState().setSnapshot({
      gameState: live.gameState,
      systemControls: live.systemControls,
      session: live.activeSession ?? null,
      question: live.activeQuestion ?? null,
    });
    if (live.theme) useGameStore.setState({ theme: live.theme });
    if (typeof live.audienceCount === "number") useGameStore.setState({ demoAudienceCount: live.audienceCount });
  }, [live]);

  useEffect(() => {
    if (tracker) useGameStore.getState().setTracker(tracker);
  }, [tracker]);

  return useMemo(
    () => ({
      mode: "convex" as const,
      competitionId,
      gameState: live?.gameState ?? null,
      systemControls: live?.systemControls ?? null,
      activeSession: live?.activeSession ?? null,
      activeQuestion: live?.activeQuestion ?? null,
      sessions,
      questions,
      participants,
      leaderboard,
      tracker,
      audienceCount: live?.audienceCount ?? 0,
      theme: (live?.theme ?? "standard") as ThemeName,
      dispatchAction,
      submitAnswer,
    }),
    [competitionId, live, sessions, questions, participants, leaderboard, tracker, dispatchAction, submitAnswer],
  );
}

// Env-driven and stable for the process lifetime, so hook identity is stable.
const useQuizBackendImpl = (isDemoMode() || !isConvexConfigured()) ? useDemoBackend : useConvexBackend;

/**
 * Safe to call in all modes. In demo mode no Convex provider is required.
 * In Convex mode this hook must be rendered under <ConvexProvider client={...}>.
 */
export function useQuizBackend(competitionId: string = DEMO_COMPETITION_ID): QuizBackend {
  return useQuizBackendImpl(competitionId);
}

export type { IntroVisibleFields, ThemeName };

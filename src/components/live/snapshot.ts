import { buildAudienceUrl } from "../../lib/qr/buildAudienceUrl";
import type { FunctionReturnType } from "convex/server";
import type { api } from "../../../convex/_generated/api";
import type { Data } from "./LivePortal";
import type {
  Session,
  Question,
  GameState,
  ParticipantProfile,
  SystemControls,
  ThemeName,
} from "@/types/domain";
import type { useGameStore } from "@/stores/useGameStore";

export const snake = (key: string) =>
  key.replace(/[A-Z]/g, (c) => "_" + c.toLowerCase());
const camel = (key: string) =>
  key.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
const iso = (ms: number) => new Date(ms).toISOString();
type Inputs = {
  data: Data;
  stage: boolean;
  rounds?: FunctionReturnType<typeof api.game.rounds>;
  players?: FunctionReturnType<typeof api.game.tracker>;
  scores?: FunctionReturnType<typeof api.events.ranking>;
  telemetry?: FunctionReturnType<typeof api.events.telemetry>;
  intro?: Record<string, unknown>;
};
export function snapshot({
  data,
  stage,
  rounds,
  players = [],
  scores = [],
  telemetry,
  intro,
}: Inputs): Partial<ReturnType<typeof useGameStore.getState>> {
  const { competition, flags, state: g, question: q, round } = data;
  const competitionId = competition._id,
    updatedAt = iso(g._creationTime);
  const running = g.phase === "live";
  const phase: GameState["phase"] = g.podium.length
    ? "podium"
    : g.intro
      ? "intro"
      : g.phase === "live"
        ? "question_active"
        : g.phase === "ready"
          ? "session_ready"
          : g.phase === "ended"
            ? "leaderboard"
            : g.phase;
  const session = (
    r: NonNullable<Data["round"]>,
    orderIndex: number,
  ): Session => ({
    id: r._id,
    competitionId,
    title: r.title,
    summary: r.summary,
    rules: r.rules,
    orderIndex,
    totalQuestions: r.count,
    status: r.ended
      ? "ended"
      : r._id === g.session_id && running
        ? "live"
        : "ready",
    questionType: q?.type ?? "multiple_choice",
    answerType: "options",
    countdownDurationSec: r.duration,
    allowSelfAdvance: r.selfPaced,
    negativeMarkingEnabled: false,
    negativeMarkValue: 0,
    defaultMcqPoints: 0,
    defaultFillBlankPoints: 0,
    defaultTrueFalsePoints: 0,
  });
  const sessions = (rounds ?? (round ? [round] : [])).map(session);
  const question: Question | null = q
    ? {
        id: q._id,
        competitionId,
        sessionId: q.session_id,
        orderIndex: q.position,
        prompt: q.prompt,
        questionType: q.type,
        answerType:
          q.type === "true_false"
            ? "boolean"
            : q.options.length
              ? "options"
              : "text_input",
        options: q.options.map((text, i) => ({
          key: String.fromCharCode(65 + i) as "A" | "B" | "C" | "D",
          text,
        })),
        correctAnswer: data.accepted?.[0] ?? "",
        acceptedAliases: data.accepted ?? [],
        points: q.points,
        timeLimitSec: q.timeLimit,
        isActive: running,
      }
    : null;
  const systemControls = {
    competitionId,
    updatedAt,
    introVisibleFields: Object.fromEntries(
      g.fields.map((k) => [k === "image" ? "profileImageUrl" : camel(k), true]),
    ),
    ...Object.fromEntries(
      Object.entries(flags)
        .filter(([, v]) => typeof v === "boolean")
        .map(([k, v]) => [camel(k), v]),
    ),
  } as unknown as SystemControls;
  const active = players.filter((p) => !p.disabled);
  const answeredCount = active.filter((p) =>
    round?.selfPaced ? p.answered === round.count : p.answered > 0,
  ).length;
  const participants = players.map(
    ({ owner, name, disabled }): ParticipantProfile => {
      const score = scores.find((s) => s.owner === owner);
      const fields: Record<string, string> = {};
      if (owner === g.intro && intro)
        for (const k of g.fields)
          if (typeof intro[k] === "string")
            fields[k === "image" ? "profileImageUrl" : camel(k)] = intro[k];
      return {
        id: owner,
        competitionId,
        fullName: name,
        branchChurch: "",
        status: disabled ? "disqualified" : "active",
        passwordPhase: competition.day ? "quiz_day" : "rehearsal",
        totalScore: score?.score ?? 0,
        cumulativeCorrectResponseTimeMs: score?.elapsed ?? 0,
        createdAt: updatedAt,
        updatedAt,
        ...fields,
      };
    },
  );
  const board =
    stage && g.podium.length
      ? g.podium.flatMap((id) => scores.filter((p) => p.owner === id))
      : scores;
  const animation = g.animation;
  const connectedPlayers =
    telemetry?.active.filter((a) => players.some((p) => p.owner === a.owner))
      .length ?? 0;
  return {
    competitionId,
    systemControls,
    theme: (competition.theme ?? "standard") as ThemeName,
    gameState: {
      competitionId,
      sessionId: g.session_id ?? null,
      activeQuestionId: q?._id ?? null,
      activeQuestionIndex: q?.position ?? g.position,
      phase,
      timerEndTimestamp: g.timer_end_timestamp
        ? iso(g.timer_end_timestamp)
        : null,
      timerDurationSec: round?.selfPaced
        ? round.duration
        : (q?.timeLimit ?? round?.duration ?? null),
      timerRemainingMsAtStop: g.remaining ?? null,
      isTimerRunning: running,
      isAnswerReveal: g.phase === "revealed",
      acceptingSubmissions:
        running &&
        !!q &&
        data.submitted === null &&
        (data.role === "audience"
          ? flags.audience_play_along_enabled
          : flags.participant_submissions_enabled),
      allowSelfAdvance: !!round?.selfPaced,
      stateVersion: g.state_version,
      lastEventId: g._id,
      lastActorRole: "system",
      updatedAt,
    },
    activeQuestion: question,
    activeSession: round ? session(round, 0) : null,
    demoSessions: sessions,
    demoQuestions: question ? [question] : [],
    demoParticipants: participants,
    demoLeaderboard: board.map((p, i) => ({
      rank: i + 1,
      participantId: p.owner,
      displayName: p.name,
      totalScore: p.score,
      cumulativeCorrectResponseTimeMs: p.elapsed,
      correctCount: 0,
      isDisqualified: false,
    })),
    tracker: round
      ? {
          sessionId: round._id,
          questionId: q?._id ?? "",
          activeCompetitorCount: active.length,
          answeredCount,
          allAnswered: !!active.length && active.length === answeredCount,
          updatedAt,
        }
      : null,
    sessionConfigs: Object.fromEntries(
      sessions.map((s) => [
        s.id,
        {
          code: data.competition.joinCode ?? competitionId,
          createdAt: updatedAt,
          activeRoundId: s.id,
          rounds: [
            {
              id: s.id,
              name: s.title,
              type: "speed_accuracy",
              durationSec: s.countdownDurationSec,
            },
          ],
        },
      ]),
    ),
    issueReports:
      telemetry?.reports.map((r) => ({
        id: r._id,
        source: "audience",
        message: r.detail,
        createdAt: iso(r._creationTime),
      })) ?? [],
    introSpotlight: {
      index: Math.max(
        0,
        players.findIndex((p) => p.owner === g.intro),
      ),
      paused: !!g.intro,
    },
    lastAnimation: animation ? { name: animation, at: Date.now() } : null,
    showQrOnStage: animation === "qr" && flags.qr_join_enabled,
    audienceUrl: buildAudienceUrl(window.location.origin, competitionId),
    presenceCounts: {
      activeCompetitorCount: connectedPlayers,
      connectedAudienceCount: 0,
    },
    demoAudienceCount: 0,
  };
}

import type {
  Competition,
  GameState,
  IntroVisibleFields,
  LeaderboardEntry,
  ParticipantProfile,
  Question,
  Session,
  Submission,
  SubmissionTracker,
  SystemControls,
  ThemeName,
} from '@/types/domain';
import type { GameEvent } from '@/types/events';
import { gradeAnswer } from '@/lib/scoring/grade';
import { DEMO_COMPETITION_ID, DEMO_COMPETITION_NAME } from '@/lib/demo/mode';
import { buildAudienceUrl } from '@/lib/qr/buildAudienceUrl';

export { isDemoMode, DEMO_COMPETITION_ID, DEMO_COMPETITION_NAME } from '@/lib/demo/mode';

/** ---- Multi-session / configurable-round model (demo-first) ---- */
export type RoundType = 'speed_accuracy' | 'pick_a_number_grid' | 'bonus_steal' | 'rapid_fire_60s' | 'custom_tie_breaker';

export interface SessionRound {
  id: string;
  name: string;
  type: RoundType;
  /** Seconds per question (Speed/MCQ) or round duration (Rapid Fire). */
  durationSec?: number;
}

export interface SessionConfig {
  code: string;
  rounds: SessionRound[];
  activeRoundId: string | null;
  createdAt: string;
}

export interface RapidFireState {
  running: boolean;
  endsAt: string | null;
  correct: number;
  wrong: number;
  skip: number;
}

export interface ScoreAdjustment {
  id: string;
  participantName: string;
  delta: number;
  reason: string;
  at: string;
}

export function makeSessionCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = globalThis.crypto?.getRandomValues?.(new Uint8Array(6))
    ?? Uint8Array.from({ length: 6 }, () => Math.floor(Math.random() * 256));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

export function defaultRoundBlueprint(): SessionRound[] {
  return [
    { id: 'round-1', name: 'Round 1 · Speed & Accuracy', type: 'speed_accuracy', durationSec: 15 },
    { id: 'round-2', name: 'Round 2 · Speed & Accuracy', type: 'speed_accuracy', durationSec: 15 },
    { id: 'round-3', name: 'Round 3 · Pick-a-Number Grid + Bonus Steal', type: 'pick_a_number_grid', durationSec: 20 },
    { id: 'round-4', name: 'Round 4 · 60s Rapid-Fire', type: 'rapid_fire_60s', durationSec: 60 },
  ];
}

export const ROUND_TYPE_LABELS: Record<RoundType, string> = {
  speed_accuracy: 'Speed & Accuracy',
  pick_a_number_grid: 'Pick-a-Number Grid',
  bonus_steal: 'Bonus Steal',
  rapid_fire_60s: '60s Rapid-Fire',
  custom_tie_breaker: 'Custom / Tie-Breaker',
};

export const DEMO_CHANNEL = 'afc-lna-live';
const DEMO_STATE_KEY = 'afc-lna-demo-state-v1';
const DEMO_SESSION_KEY = 'afc-lna-demo-session';
const DEMO_ROLE_KEY = 'afc-lna-demo-role';
const AUDIENCE_JOINED_KEY = 'afc-lna-demo-audience-joined';
const SYNC_EVENT = 'afc-demo-sync';

export type DemoRole = 'admin' | 'quizmaster' | 'participant' | 'audience';

export type DemoSnapshot = {
  competition: Competition;
  competitionId: string;
  competitionName: string;
  theme: ThemeName;
  sessions: Session[];
  questions: Question[];
  participants: ParticipantProfile[];
  leaderboard: LeaderboardEntry[];
  audienceCount: number;
  gameState: GameState;
  systemControls: SystemControls;
  activeSession: Session;
  activeQuestion: Question | null;
  tracker: SubmissionTracker | null;
  showQrOnStage: boolean;
  stageLeaderboardVisible: boolean;
  audienceUrl: string;
  lastAnimation: { name: string; at: number } | null;
  introSpotlight: { paused: boolean; index: number };
  issueReports: Array<{ id: string; message: string; source: string; createdAt: string }>;
  sessionConfigs: Record<string, SessionConfig>;
  claimedNumbers: number[];
  rapidFire: RapidFireState;
  scoreAdjustments: ScoreAdjustment[];
  submissions: Submission[];
};

export type DemoAction =
  | 'PUSH_QUESTION'
  | 'START_TIMER'
  | 'STOP_TIMER_REVEAL'
  | 'NEXT_QUESTION'
  | 'KILL_SWITCH_UPDATED'
  | 'INTRO_FIELDS_UPDATED'
  | 'THEME_CHANGED'
  | 'QR_TOGGLED'
  | 'STAGE_LEADERBOARD_TOGGLED'
  | 'STAGE_ANIMATION'
  | 'INTRO_SPOTLIGHT_UPDATED'
  | 'FLAG_ISSUE_REPORTED'
  | 'SESSION_CREATED'
  | 'ACTIVE_SESSION_SWITCHED'
  | 'SESSION_ROUNDS_UPDATED'
  | 'ACTIVE_ROUND_UPDATED'
  | 'NUMBER_CLAIMED'
  | 'NUMBER_CLAIM_CLEARED'
  | 'BONUS_STEAL_AWARDED'
  | 'RAPID_FIRE_START'
  | 'RAPID_FIRE_MARK'
  | 'RAPID_FIRE_STOP'
  | 'SCORE_ADJUSTED'
  | 'QUESTIONS_IMPORTED'
  | 'SET_PHASE'
  | 'ROUND_60_SELF_PACE_UPDATED'
  | 'AUDIENCE_JOINED'
  | 'PARTICIPANT_JOINED'
  | 'SIMULATE_ALL_ANSWERED';

type SyncHandler = (snapshot: DemoSnapshot, event?: GameEvent) => void;

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function demoId(prefix = 'demo') {
  const uuid = globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
  return `${prefix}_${uuid}`;
}

function avatar(initials: string, from: string, to: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160"><defs><linearGradient id="g" x1="0" x2="1" y1="0" y2="1"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="160" height="160" rx="80" fill="url(#g)"/><circle cx="80" cy="60" r="27" fill="rgba(255,255,255,.82)"/><path d="M28 145c8-32 27-48 52-48s44 16 52 48" fill="rgba(255,255,255,.82)"/><text x="80" y="68" text-anchor="middle" font-family="Arial,sans-serif" font-size="24" font-weight="700" fill="${from}">${initials}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}


function createSeedSnapshot(): DemoSnapshot {
  const nowIso = new Date().toISOString();
  const competition: Competition = {
    id: DEMO_COMPETITION_ID,
    slug: DEMO_COMPETITION_ID,
    name: DEMO_COMPETITION_NAME,
    description: '',
    theme: 'standard',
    activeSessionId: 'session-1',
    isPredictionLocked: false,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const sessions: Session[] = [
    {
      id: 'session-1', competitionId: DEMO_COMPETITION_ID, title: 'Session 1',
      summary: 'Configure rounds and import questions to begin.', rules: 'Follow the Quizmaster instructions for each round.',
      questionType: 'multiple_choice', answerType: 'options', status: 'ready', orderIndex: 0,
      countdownDurationSec: 15, allowSelfAdvance: false, negativeMarkingEnabled: false, negativeMarkValue: 0,
      defaultMcqPoints: 10, defaultFillBlankPoints: 15, defaultTrueFalsePoints: 10, totalQuestions: 0,
      startedAt: null, endedAt: null,
    },
  ];

  const questions: Question[] = [];
  // Demo seed: clean slate (no fake participants/scores). Real joins happen via PARTICIPANT_JOINED.
  const participants: ParticipantProfile[] = [];
  const leaderboard: LeaderboardEntry[] = [];
  const introVisibleFields: IntroVisibleFields = {
    fullName: true, branchChurch: true, school: true, occupationSkills: true,
    futureAmbition: true, spiritualAmbition: true, christianExperiences: true,
    factAboutMe: true, lifePhilosophy: true, profileImageUrl: true,
    dateOfBirth: false, email: false, phoneNumber: false,
  };

  const systemControls: SystemControls = {
    competitionId: DEMO_COMPETITION_ID,
    participantSiteEnabled: true, quizmasterSiteEnabled: true, audienceSiteEnabled: true, stageSiteEnabled: true,
    globalClockEnabled: true, audienceVotingEnabled: true, audiencePlayAlongEnabled: true, audiencePredictionEnabled: true,
    audiencePredictionLocked: false, malpracticeReportingEnabled: true, qrJoinEnabled: true,
    participantSubmissionsEnabled: true, participantProfileEditEnabled: true,
    introVisibleFields, updatedAt: nowIso, updatedBy: 'demo-admin',
  };

  const gameState: GameState = {
    competitionId: DEMO_COMPETITION_ID,
    sessionId: sessions[0].id,
    activeQuestionId: null,
    activeQuestionIndex: null,
    phase: 'session_ready',
    timerEndTimestamp: null,
    timerDurationSec: 15,
    timerRemainingMsAtStop: null,
    isTimerRunning: false,
    isAnswerReveal: false,
    acceptingSubmissions: false,
    allowSelfAdvance: false,
    stateVersion: 1,
    lastEventId: 'demo-seed',
    lastActorRole: 'system',
    lastActorId: null,
    updatedAt: nowIso,
  };

  return {
    competition,
    competitionId: DEMO_COMPETITION_ID,
    competitionName: DEMO_COMPETITION_NAME,
    theme: 'standard',
    sessions,
    questions,
    participants,
    leaderboard,
    audienceCount: 0,
    gameState,
    systemControls,
    activeSession: sessions[0],
    activeQuestion: null,
    tracker: {
      sessionId: sessions[0].id,
      questionId: '',
      answeredCount: 0,
      activeCompetitorCount: 0,
      allAnswered: false,
      updatedAt: nowIso,
    },
    showQrOnStage: false,
    stageLeaderboardVisible: false,
    audienceUrl: buildAudienceUrl(
      typeof window !== 'undefined' ? window.location.origin : process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
      DEMO_COMPETITION_ID,
    ),
    lastAnimation: null,
    introSpotlight: { paused: false, index: 0 },
    issueReports: [],
    sessionConfigs: Object.fromEntries(sessions.map((s, i) => [s.id, {
      code: `LNA${String(101 + i)}`,
      rounds: defaultRoundBlueprint(),
      activeRoundId: 'round-1',
      createdAt: nowIso,
    } as SessionConfig])),
    claimedNumbers: [],
    rapidFire: { running: false, endsAt: null, correct: 0, wrong: 0, skip: 0 },
    scoreAdjustments: [],
    submissions: [],
  };
}

let channel: BroadcastChannel | null = null;
let tabId: string | null = null;

function getTabId() {
  if (!tabId) tabId = demoId('tab');
  return tabId;
}

function getChannel() {
  if (channel || typeof BroadcastChannel === 'undefined') return channel;
  channel = new BroadcastChannel(DEMO_CHANNEL);
  return channel;
}

export function readDemoSnapshot(): DemoSnapshot {
  const seed = createSeedSnapshot();
  if (typeof window === 'undefined') return seed;
  try {
    const raw = window.localStorage.getItem(DEMO_STATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DemoSnapshot>;
      if (parsed?.gameState && parsed?.systemControls && parsed?.participants) {
        return {
          ...seed,
          ...parsed,
          competition: parsed.competition ?? seed.competition,
          sessions: parsed.sessions ?? seed.sessions,
          questions: parsed.questions ?? seed.questions,
          leaderboard: parsed.leaderboard ?? seed.leaderboard,
          sessionConfigs: parsed.sessionConfigs ?? seed.sessionConfigs,
          claimedNumbers: parsed.claimedNumbers ?? [],
          rapidFire: parsed.rapidFire ?? seed.rapidFire,
          scoreAdjustments: parsed.scoreAdjustments ?? [],
          showQrOnStage: Boolean(parsed.showQrOnStage),
          stageLeaderboardVisible: Boolean(parsed.stageLeaderboardVisible),
          introSpotlight: parsed.introSpotlight ?? seed.introSpotlight,
          issueReports: parsed.issueReports ?? [],
          submissions: parsed.submissions ?? [],
        } as DemoSnapshot;
      }
    }
  } catch {
    // Corrupt demo state falls back to the seed.
  }
  writeDemoSnapshot(seed);
  return seed;
}

export function writeDemoSnapshot(snapshot: DemoSnapshot) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DEMO_STATE_KEY, JSON.stringify(snapshot));
  } catch {
    // Storage may be unavailable in private mode; BroadcastChannel still works.
  }
}

function makeEvent(
  type: GameEvent['type'],
  snapshot: DemoSnapshot,
  stateVersion: number,
  eventId: string,
  serverTs: string,
  actorRole: 'admin' | 'quizmaster' | 'system',
  payload: Record<string, unknown>,
): GameEvent {
  return {
    type,
    eventId,
    competitionId: snapshot.competitionId,
    stateVersion,
    serverTs,
    actorRole,
    payload: {
      ...payload,
      gameState: snapshot.gameState,
      systemControls: snapshot.systemControls,
      session: snapshot.activeSession,
      question: snapshot.activeQuestion,
    },
  } as unknown as GameEvent;
}

function emitDemoSync(snapshot: DemoSnapshot, event?: GameEvent) {
  writeDemoSnapshot(snapshot);
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(SYNC_EVENT, { detail: { snapshot, event } }));
  const bc = getChannel();
  try {
    bc?.postMessage({ source: getTabId(), snapshot, event });
  } catch {
    // BroadcastChannel may be blocked; storage events are the fallback.
  }
}

export function subscribeDemoSync(handler: SyncHandler): () => void {
  if (typeof window === 'undefined') return () => undefined;

  const onLocal = (e: Event) => {
    const detail = (e as CustomEvent<{ snapshot: DemoSnapshot; event?: GameEvent }>).detail;
    if (detail?.snapshot) handler(detail.snapshot, detail.event);
  };
  const onStorage = (e: StorageEvent) => {
    if (e.key !== DEMO_STATE_KEY || !e.newValue) return;
    try {
      handler(JSON.parse(e.newValue) as DemoSnapshot);
    } catch {
      // ignore malformed external writes
    }
  };

  window.addEventListener(SYNC_EVENT, onLocal);
  window.addEventListener('storage', onStorage);

  const bc = getChannel();
  if (bc) {
    bc.onmessage = (e: MessageEvent<{ source?: string; snapshot?: DemoSnapshot; event?: GameEvent }>) => {
      if (!e.data || e.data.source === getTabId() || !e.data.snapshot) return;
      handler(e.data.snapshot, e.data.event);
    };
  }

  return () => {
    window.removeEventListener(SYNC_EVENT, onLocal);
    window.removeEventListener('storage', onStorage);
    if (bc) bc.onmessage = null;
  };
}

/** Mutate demo state and broadcast to every open tab in one step. */
export function publishDemoAction(
  action: DemoAction,
  payload: Record<string, unknown> = {},
  actorRole: 'admin' | 'quizmaster' | 'system' | 'participant' = 'quizmaster',
): { event: GameEvent; snapshot: DemoSnapshot } {
  const snapshot = clone(readDemoSnapshot());
  const version = snapshot.gameState.stateVersion + 1;
  const nowIso = new Date().toISOString();
  const eventId = demoId('evt');

  let eventType: GameEvent['type'] = 'STATE_SNAPSHOT';
  let eventPayload: Record<string, unknown> = {};

  switch (action) {
    case 'PUSH_QUESTION': {
      const questionId = String(payload.questionId ?? snapshot.activeQuestion?.id ?? snapshot.questions[0]?.id ?? '');
      const question = snapshot.questions.find((q) => q.id === questionId) ?? snapshot.questions[0];
      if (question) {
        const duration = Number(payload.timerDurationSec ?? question.timeLimitSec ?? 10);
        const startNow = payload.startNow !== false;
        snapshot.activeQuestion = { ...question, isActive: true };
        snapshot.questions = snapshot.questions.map((q) => ({ ...q, isActive: q.id === question.id }));
        snapshot.activeSession = snapshot.sessions.find((s) => s.id === question.sessionId) ?? snapshot.activeSession;
        snapshot.gameState = {
          ...snapshot.gameState,
          sessionId: question.sessionId,
          activeQuestionId: question.id,
          activeQuestionIndex: question.orderIndex,
          phase: startNow ? 'question_active' : 'session_ready',
          timerEndTimestamp: startNow ? new Date(Date.now() + duration * 1000).toISOString() : null,
          timerDurationSec: duration,
          timerRemainingMsAtStop: null,
          isTimerRunning: startNow,
          isAnswerReveal: false,
          acceptingSubmissions: startNow,
        };
        snapshot.tracker = {
          sessionId: question.sessionId,
          questionId: question.id,
          answeredCount: 0,
          activeCompetitorCount: snapshot.participants.filter((p) => p.status === 'active').length,
          allAnswered: false,
          updatedAt: nowIso,
        };
        eventType = 'QUESTION_PUSHED';
        eventPayload = { sessionId: question.sessionId, question: snapshot.activeQuestion };
      }
      break;
    }
    case 'START_TIMER': {
      const duration = Number(payload.timerDurationSec ?? snapshot.gameState.timerDurationSec ?? 10);
      snapshot.gameState = {
        ...snapshot.gameState,
        phase: 'question_active',
        timerEndTimestamp: new Date(Date.now() + duration * 1000).toISOString(),
        timerDurationSec: duration,
        timerRemainingMsAtStop: null,
        isTimerRunning: true,
        isAnswerReveal: false,
        acceptingSubmissions: true,
      };
      eventType = 'TIMER_STARTED';
      break;
    }
    case 'STOP_TIMER_REVEAL': {
      const remainingMs = snapshot.gameState.timerEndTimestamp
        ? Math.max(0, new Date(snapshot.gameState.timerEndTimestamp).getTime() - Date.now())
        : 0;
      snapshot.gameState = {
        ...snapshot.gameState,
        phase: 'revealed',
        isTimerRunning: false,
        isAnswerReveal: true,
        acceptingSubmissions: false,
        timerRemainingMsAtStop: remainingMs,
      };
      if (snapshot.activeQuestion) {
        snapshot.activeQuestion = { ...snapshot.activeQuestion, explanation: snapshot.activeQuestion.explanation ?? '' };
      }
      eventType = 'TIMER_STOPPED_REVEAL';
      eventPayload = {
        reason: 'manual',
        correctAnswer: snapshot.activeQuestion?.correctAnswer ?? null,
        explanation: snapshot.activeQuestion?.explanation ?? null,
      };
      break;
    }
    case 'NEXT_QUESTION': {
      const currentIndex = snapshot.gameState.activeQuestionIndex ?? -1;
      const next = snapshot.questions.find((q) => q.orderIndex === currentIndex + 1) ?? null;
      snapshot.activeQuestion = next;
      snapshot.questions = snapshot.questions.map((q) => ({ ...q, isActive: q.id === next?.id }));
      snapshot.gameState = {
        ...snapshot.gameState,
        phase: next ? 'session_ready' : 'leaderboard',
        activeQuestionId: next?.id ?? null,
        activeQuestionIndex: next?.orderIndex ?? null,
        isTimerRunning: false,
        isAnswerReveal: false,
        acceptingSubmissions: false,
        timerEndTimestamp: null,
        timerRemainingMsAtStop: null,
      };
      eventType = 'NEXT_QUESTION';
      eventPayload = { nextQuestionId: next?.id ?? null };
      break;
    }
    case 'KILL_SWITCH_UPDATED': {
      const patch = (payload.controls ?? {}) as Partial<SystemControls>;
      snapshot.systemControls = {
        ...snapshot.systemControls,
        ...patch,
        updatedAt: nowIso,
        updatedBy: typeof payload.actorId === 'string' ? payload.actorId : 'demo-admin',
      };
      eventType = 'SYSTEM_CONTROLS_UPDATED';
      eventPayload = { systemControls: snapshot.systemControls, target: payload.target ?? null };
      break;
    }
    case 'INTRO_FIELDS_UPDATED': {
      const patch = (payload.fields ?? {}) as Partial<IntroVisibleFields>;
      snapshot.systemControls = {
        ...snapshot.systemControls,
        introVisibleFields: { ...snapshot.systemControls.introVisibleFields, ...patch },
        updatedAt: nowIso,
        updatedBy: 'demo-admin',
      };
      eventType = 'SYSTEM_CONTROLS_UPDATED';
      eventPayload = { systemControls: snapshot.systemControls };
      break;
    }
    case 'THEME_CHANGED': {
      snapshot.theme = (payload.theme ?? 'standard') as ThemeName;
      snapshot.competition = { ...snapshot.competition, theme: snapshot.theme, updatedAt: nowIso };
      eventType = 'THEME_CHANGED';
      eventPayload = { theme: snapshot.theme };
      break;
    }
    case 'QR_TOGGLED': {
      const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
      const url = String(payload.audienceUrl ?? buildAudienceUrl(origin, snapshot.competitionId));
      snapshot.showQrOnStage = Boolean(payload.showOnStage);
      snapshot.audienceUrl = url;
      eventType = 'QR_TOGGLED';
      eventPayload = { showOnStage: snapshot.showQrOnStage, audienceUrl: url };
      break;
    }
    case 'STAGE_LEADERBOARD_TOGGLED': {
      snapshot.stageLeaderboardVisible = payload.visible === undefined
        ? !snapshot.stageLeaderboardVisible
        : Boolean(payload.visible);
      eventType = 'STATE_SNAPSHOT';
      eventPayload = { stageLeaderboardVisible: snapshot.stageLeaderboardVisible };
      break;
    }
    case 'STAGE_ANIMATION': {
      const animation = String(payload.animation ?? 'stage_transition');
      snapshot.lastAnimation = { name: animation, at: Date.now() };
      if (animation === 'winner_reveal') snapshot.gameState.phase = 'podium';
      if (animation === 'intro' || animation === 'participant_intro') snapshot.gameState.phase = 'intro';
      eventType = 'STAGE_ANIMATION';
      eventPayload = { animation, durationMs: Number(payload.durationMs ?? 2500) };
      break;
    }
    case 'INTRO_SPOTLIGHT_UPDATED': {
      const total = Math.max(1, snapshot.participants.length);
      const current = snapshot.introSpotlight ?? { paused: false, index: 0 };
      const action = String(payload.action ?? '');
      let paused = typeof payload.paused === 'boolean' ? payload.paused : current.paused;
      let index = typeof payload.index === 'number' ? payload.index : current.index;
      if (action === 'pause') paused = true;
      if (action === 'play') paused = false;
      if (action === 'toggle') paused = !paused;
      if (action === 'next') index = (index + 1) % total;
      if (action === 'prev') index = (index - 1 + total) % total;
      snapshot.introSpotlight = { paused, index: ((index % total) + total) % total };
      eventType = 'STAGE_ANIMATION';
      eventPayload = { animation: 'intro_spotlight_control', durationMs: 0, introSpotlight: snapshot.introSpotlight };
      break;
    }
    case 'FLAG_ISSUE_REPORTED': {
      const report = {
        id: demoId('issue'),
        message: String(payload.message ?? '').trim().slice(0, 500),
        source: String(payload.source ?? 'participant'),
        createdAt: new Date().toISOString(),
      };
      if (report.message) snapshot.issueReports = [report, ...(snapshot.issueReports ?? [])].slice(0, 20);
      eventType = 'STATE_SNAPSHOT';
      eventPayload = { issueReport: report };
      break;
    }
    case 'SESSION_CREATED': {
      const title = String(payload.title ?? '').trim() || `Session ${snapshot.sessions.length + 1}`;
      const code = String(payload.code ?? makeSessionCode()).toUpperCase().slice(0, 6);
      const id = demoId('session');
      const session: Session = {
        id, competitionId: snapshot.competitionId, title,
        summary: 'Custom session using the standard 4-round blueprint.',
        rules: 'Follow the round rules shown by the Quizmaster.',
        questionType: 'multiple_choice', answerType: 'options', status: 'ready',
        orderIndex: snapshot.sessions.length, countdownDurationSec: 15, allowSelfAdvance: false,
        negativeMarkingEnabled: false, negativeMarkValue: 0, defaultMcqPoints: 10,
        defaultFillBlankPoints: 15, defaultTrueFalsePoints: 10, totalQuestions: 0,
        startedAt: null, endedAt: null,
      };
      snapshot.sessions = [...snapshot.sessions, session];
      snapshot.sessionConfigs = {
        ...snapshot.sessionConfigs,
        [id]: { code, rounds: defaultRoundBlueprint(), activeRoundId: 'round-1', createdAt: nowIso },
      };
      snapshot.activeSession = session;
      snapshot.competition = { ...snapshot.competition, activeSessionId: id, updatedAt: nowIso };
      snapshot.activeQuestion = null;
      snapshot.gameState = {
        ...snapshot.gameState,
        sessionId: id, activeQuestionId: null, activeQuestionIndex: null, phase: 'session_ready',
        isTimerRunning: false, isAnswerReveal: false, acceptingSubmissions: false, timerEndTimestamp: null,
      };
      snapshot.tracker = {
        sessionId: id, questionId: '', answeredCount: 0,
        activeCompetitorCount: snapshot.participants.filter((p) => p.status === 'active').length,
        allAnswered: false, updatedAt: nowIso,
      };
      eventType = 'STATE_SNAPSHOT';
      eventPayload = { sessionId: id, code };
      break;
    }
    case 'ACTIVE_SESSION_SWITCHED': {
      const sessionId = String(payload.sessionId ?? '');
      const session = snapshot.sessions.find((s) => s.id === sessionId);
      if (session) {
        const firstQuestion = snapshot.questions.find((q) => q.sessionId === session.id) ?? null;
        snapshot.activeSession = session;
        snapshot.competition = { ...snapshot.competition, activeSessionId: session.id, updatedAt: nowIso };
        snapshot.activeQuestion = firstQuestion;
        snapshot.questions = snapshot.questions.map((q) => ({ ...q, isActive: q.id === firstQuestion?.id }));
        snapshot.gameState = {
          ...snapshot.gameState,
          sessionId: session.id, activeQuestionId: firstQuestion?.id ?? null,
          activeQuestionIndex: firstQuestion?.orderIndex ?? null, phase: 'session_ready',
          isTimerRunning: false, isAnswerReveal: false, acceptingSubmissions: false,
          timerEndTimestamp: null, timerRemainingMsAtStop: null,
        };
        snapshot.tracker = {
          sessionId: session.id, questionId: firstQuestion?.id ?? '', answeredCount: 0,
          activeCompetitorCount: snapshot.participants.filter((p) => p.status === 'active').length,
          allAnswered: false, updatedAt: nowIso,
        };
        eventType = 'STATE_SNAPSHOT';
        eventPayload = { sessionId: session.id, code: snapshot.sessionConfigs[session.id]?.code ?? null };
      }
      break;
    }
    case 'SESSION_ROUNDS_UPDATED': {
      const sessionId = String(payload.sessionId ?? snapshot.activeSession.id);
      const rounds = Array.isArray(payload.rounds) ? (payload.rounds as SessionRound[]) : [];
      const current = snapshot.sessionConfigs[sessionId]
        ?? { code: makeSessionCode(), rounds: defaultRoundBlueprint(), activeRoundId: null, createdAt: nowIso };
      snapshot.sessionConfigs = { ...snapshot.sessionConfigs, [sessionId]: { ...current, rounds } };
      const activeRound = rounds.find((r) => r.id === (current.activeRoundId ?? ''));
      if (activeRound?.durationSec && activeRound.durationSec > 0 && snapshot.activeSession.id === sessionId) {
        const d = activeRound.durationSec;
        snapshot.gameState = { ...snapshot.gameState, timerDurationSec: d };
        snapshot.activeSession = { ...snapshot.activeSession, countdownDurationSec: d };
        snapshot.sessions = snapshot.sessions.map((s) => s.id === sessionId ? { ...s, countdownDurationSec: d } : s);
      }
      eventType = 'STATE_SNAPSHOT';
      eventPayload = { sessionId, roundCount: rounds.length };
      break;
    }
    case 'ACTIVE_ROUND_UPDATED': {
      const sessionId = String(payload.sessionId ?? snapshot.activeSession.id);
      const roundId = String(payload.roundId ?? '');
      const current = snapshot.sessionConfigs[sessionId]
        ?? { code: makeSessionCode(), rounds: defaultRoundBlueprint(), activeRoundId: null, createdAt: nowIso };
      const activeRound = current.rounds.find((r) => r.id === roundId);
      snapshot.sessionConfigs = { ...snapshot.sessionConfigs, [sessionId]: { ...current, activeRoundId: roundId } };
      snapshot.claimedNumbers = [];
      snapshot.rapidFire = { running: false, endsAt: null, correct: 0, wrong: 0, skip: 0 };
      if (activeRound?.durationSec && activeRound.durationSec > 0) {
        const d = activeRound.durationSec;
        snapshot.gameState = { ...snapshot.gameState, timerDurationSec: d };
        if (snapshot.activeSession.id === sessionId) {
          snapshot.activeSession = { ...snapshot.activeSession, countdownDurationSec: d };
          snapshot.sessions = snapshot.sessions.map((s) => s.id === sessionId ? { ...s, countdownDurationSec: d } : s);
        }
      }
      eventType = 'STATE_SNAPSHOT';
      eventPayload = { sessionId, roundId };
      break;
    }
    case 'NUMBER_CLAIMED': {
      const n = Number(payload.number);
      if (Number.isInteger(n) && n >= 1 && n <= 30 && !snapshot.claimedNumbers.includes(n)) {
        snapshot.claimedNumbers = [...snapshot.claimedNumbers, n].sort((a, b) => a - b);
      }
      eventType = 'STATE_SNAPSHOT';
      eventPayload = { number: n, claimed: snapshot.claimedNumbers };
      break;
    }
    case 'NUMBER_CLAIM_CLEARED': {
      snapshot.claimedNumbers = [];
      eventType = 'STATE_SNAPSHOT';
      break;
    }
    case 'BONUS_STEAL_AWARDED': {
      const participantId = String(payload.participantId ?? '');
      const points = Number(payload.points ?? 500);
      const reason = String(payload.reason ?? '').trim() || 'Bonus steal (500 pts)';
      const participant = snapshot.participants.find((p) => p.id === participantId);
      if (participant && points) {
        participant.totalScore += points;
        const entry = snapshot.leaderboard.find((l) => l.participantId === participant.id);
        if (entry) entry.totalScore = participant.totalScore;
        snapshot.leaderboard = [...snapshot.leaderboard]
          .sort((a, b) => b.totalScore - a.totalScore || a.cumulativeCorrectResponseTimeMs - b.cumulativeCorrectResponseTimeMs)
          .map((l, i) => ({ ...l, rank: i + 1 }));
        snapshot.scoreAdjustments = [{
          id: demoId('adj'), participantName: participant.fullName, delta: points, reason, at: nowIso,
        }, ...(snapshot.scoreAdjustments ?? [])].slice(0, 10);
        eventType = 'STATE_SNAPSHOT';
        eventPayload = { participantId, points, reason };
      }
      break;
    }
    case 'RAPID_FIRE_START': {
      const duration = Number(payload.durationSec ?? 60);
      const endsAt = new Date(Date.now() + duration * 1000).toISOString();
      snapshot.rapidFire = { running: true, endsAt, correct: 0, wrong: 0, skip: 0 };
      snapshot.gameState = {
        ...snapshot.gameState, phase: 'question_active', timerEndTimestamp: endsAt,
        timerDurationSec: duration, isTimerRunning: true, isAnswerReveal: false, acceptingSubmissions: true,
      };
      eventType = 'STATE_SNAPSHOT';
      break;
    }
    case 'RAPID_FIRE_MARK': {
      const outcome = (['correct', 'wrong', 'skip'].includes(String(payload.outcome))
        ? String(payload.outcome) : 'correct') as 'correct' | 'wrong' | 'skip';
      const rf = snapshot.rapidFire ?? { running: false, endsAt: null, correct: 0, wrong: 0, skip: 0 };
      snapshot.rapidFire = { ...rf, [outcome]: rf[outcome] + 1 };
      eventType = 'STATE_SNAPSHOT';
      eventPayload = { outcome, totals: snapshot.rapidFire };
      break;
    }
    case 'RAPID_FIRE_STOP': {
      const rf = snapshot.rapidFire ?? { running: false, endsAt: null, correct: 0, wrong: 0, skip: 0 };
      snapshot.rapidFire = { ...rf, running: false };
      snapshot.gameState = {
        ...snapshot.gameState, isTimerRunning: false, acceptingSubmissions: false,
        timerRemainingMsAtStop: rf.endsAt ? Math.max(0, new Date(rf.endsAt).getTime() - Date.now()) : 0,
      };
      eventType = 'STATE_SNAPSHOT';
      break;
    }
    case 'SCORE_ADJUSTED': {
      const participantId = String(payload.participantId ?? '');
      const delta = Number(payload.delta ?? 0);
      const reason = String(payload.reason ?? '').trim() || 'Manual score adjustment';
      const participant = snapshot.participants.find((p) => p.id === participantId);
      if (participant && delta !== 0) {
        participant.totalScore = Math.max(0, participant.totalScore + delta);
        const entry = snapshot.leaderboard.find((l) => l.participantId === participant.id);
        if (entry) entry.totalScore = participant.totalScore;
        snapshot.leaderboard = [...snapshot.leaderboard]
          .sort((a, b) => b.totalScore - a.totalScore || a.cumulativeCorrectResponseTimeMs - b.cumulativeCorrectResponseTimeMs)
          .map((l, i) => ({ ...l, rank: i + 1 }));
        snapshot.scoreAdjustments = [{
          id: demoId('adj'), participantName: participant.fullName, delta, reason, at: nowIso,
        }, ...(snapshot.scoreAdjustments ?? [])].slice(0, 10);
        eventType = 'STATE_SNAPSHOT';
        eventPayload = { participantId, delta, reason };
      }
      break;
    }
    case 'QUESTIONS_IMPORTED': {
      const sessionId = String(payload.sessionId ?? snapshot.activeSession.id);
      const replace = payload.replace !== false;
      const incoming = Array.isArray(payload.questions) ? (payload.questions as Array<Record<string, unknown>>) : [];
      const mapped: Question[] = incoming.map((q, i) => {
        const qt = String(q.questionType ?? 'multiple_choice');
        const questionType = (['multiple_choice', 'fill_in_blank', 'true_false', 'buzzer'].includes(qt)
          ? qt
          : 'multiple_choice') as unknown as Question['questionType'];
        const answerType = (['options', 'text_input', 'boolean'].includes(String(q.answerType))
          ? String(q.answerType)
          : questionType === 'fill_in_blank' ? 'text_input' : questionType === 'true_false' ? 'boolean' : questionType === ('buzzer' as unknown) ? 'text_input' : 'options') as Question['answerType'];
        const options = Array.isArray(q.options)
          ? (q.options as Array<{ key?: string; text?: string }>).slice(0, 4).map((o, idx) => ({
              key: ((o.key as string) || (['A', 'B', 'C', 'D'][idx] ?? 'A')) as 'A' | 'B' | 'C' | 'D',
              text: String(o.text ?? ''),
            })).filter((o) => o.text.trim())
          : [];
        return {
          id: String(q.id ?? demoId('q')),
          sessionId,
          competitionId: snapshot.competitionId,
          orderIndex: i,
          prompt: String(q.prompt ?? '').trim(),
          questionType,
          answerType,
          options,
          correctAnswer: String(q.correctAnswer ?? ''),
          acceptedAliases: Array.isArray(q.acceptedAliases) ? (q.acceptedAliases as unknown[]).map(String).filter(Boolean) : [],
          points: Number(q.points ?? (questionType === 'fill_in_blank' ? 15 : 10)),
          timeLimitSec: q.timeLimitSec == null ? null : Number(q.timeLimitSec),
          mediaUrl: null,
          explanation: q.explanation ? String(q.explanation) : null,
          isActive: i === 0,
        } as Question;
      }).filter((q) => q.prompt);

      if (mapped.length === 0) {
        eventType = 'STATE_SNAPSHOT';
        break;
      }

      const otherQuestions = replace ? snapshot.questions.filter((q) => q.sessionId !== sessionId) : snapshot.questions;
      snapshot.questions = [...otherQuestions, ...mapped].sort((a, b) => a.orderIndex - b.orderIndex);
      snapshot.sessions = snapshot.sessions.map((s) => s.id === sessionId ? { ...s, totalQuestions: mapped.length } : s);
      if (snapshot.activeSession.id === sessionId) {
        snapshot.activeSession = { ...snapshot.activeSession, totalQuestions: mapped.length };
        snapshot.activeQuestion = mapped[0] ?? null;
        snapshot.gameState = {
          ...snapshot.gameState,
          sessionId,
          activeQuestionId: mapped[0]?.id ?? null,
          activeQuestionIndex: mapped[0] ? 0 : null,
          phase: 'session_ready',
          isTimerRunning: false,
          isAnswerReveal: false,
          acceptingSubmissions: false,
          timerEndTimestamp: null,
          timerRemainingMsAtStop: null,
        };
        snapshot.tracker = {
          sessionId,
          questionId: mapped[0]?.id ?? '',
          answeredCount: 0,
          activeCompetitorCount: snapshot.participants.filter((p) => p.status === 'active').length,
          allAnswered: false,
          updatedAt: nowIso,
        };
      }
      eventType = 'STATE_SNAPSHOT';
      eventPayload = { sessionId, imported: mapped.length };
      break;
    }
    case 'SET_PHASE': {
      snapshot.gameState.phase = (payload.phase ?? 'idle') as GameState['phase'];
      eventType = 'STATE_SNAPSHOT';
      break;
    }
    case 'ROUND_60_SELF_PACE_UPDATED': {
      const allow = Boolean(payload.allowSelfAdvance);
      snapshot.gameState.allowSelfAdvance = allow;
      snapshot.activeSession = { ...snapshot.activeSession, allowSelfAdvance: allow };
      snapshot.sessions = snapshot.sessions.map((s) => (s.id === snapshot.activeSession.id ? { ...s, allowSelfAdvance: allow } : s));
      eventType = 'STATE_SNAPSHOT';
      break;
    }
    case 'AUDIENCE_JOINED': {
      snapshot.audienceCount += Math.max(1, Number(payload.delta ?? 1));
      eventType = 'STATE_SNAPSHOT';
      break;
    }
    case 'PARTICIPANT_JOINED': {
      const fullName = String(payload.fullName ?? '').trim();
      if (fullName) {
        const exists = snapshot.participants.find((p) => p.fullName.toLowerCase() === fullName.toLowerCase());
        if (exists) {
          if (exists.status !== 'active') exists.status = 'active';
        } else {
          const p: ParticipantProfile = {
            id: demoId('participant'),
            competitionId: snapshot.competitionId,
            authUserId: null,
            fullName,
            branchChurch: 'Guest',
            profileImageUrl: avatar(fullName.split(/\s+/).map((n) => n[0]).slice(0,2).join('').toUpperCase() || 'P', '#0A08AB', '#0D0F0E'),
            status: 'active',
            passwordPhase: 'rehearsal',
            totalScore: 0,
            cumulativeCorrectResponseTimeMs: 0,
            createdAt: nowIso,
            updatedAt: nowIso,
          };
          snapshot.participants = [...snapshot.participants, p];
          snapshot.leaderboard = [...snapshot.leaderboard, {
            rank: snapshot.leaderboard.length + 1,
            participantId: p.id,
            displayName: p.fullName,
            branchChurch: p.branchChurch,
            totalScore: 0,
            cumulativeCorrectResponseTimeMs: 0,
            correctCount: 0,
            isDisqualified: false,
          }];
        }
        const activeCount = snapshot.participants.filter((p) => p.status === 'active').length;
        snapshot.gameState = { ...snapshot.gameState };
        if (snapshot.tracker) snapshot.tracker = { ...snapshot.tracker, activeCompetitorCount: activeCount, updatedAt: nowIso };
      }
      eventType = 'STATE_SNAPSHOT';
      eventPayload = { fullName };
      break;
    }
    case 'SIMULATE_ALL_ANSWERED': {
      const active = snapshot.participants.filter((p) => p.status === 'active');
      const questionId = snapshot.gameState.activeQuestionId ?? snapshot.questions[0]?.id ?? '';
      const existing = new Set(
        snapshot.submissions
          .filter((s) => s.questionId === questionId && s.source === 'participant')
          .map((s) => s.participantId),
      );
      active.forEach((p, index) => {
        if (existing.has(p.id)) return;
        snapshot.submissions.push({
          id: demoId('sub'), competitionId: snapshot.competitionId,
          sessionId: snapshot.gameState.sessionId ?? snapshot.activeSession.id,
          questionId, participantId: p.id, source: 'participant',
          answer: index % 2 === 0 ? 'A' : 'B', responseTimeMs: 1800 + index * 400,
          submittedAt: nowIso, status: 'confirmed',
        });
      });
      snapshot.tracker = {
        sessionId: snapshot.gameState.sessionId ?? snapshot.activeSession.id,
        questionId,
        answeredCount: active.length,
        activeCompetitorCount: active.length,
        allAnswered: active.length > 0,
        updatedAt: nowIso,
      };
      eventType = 'TRACKER_UPDATED';
      eventPayload = { questionId, answeredCount: active.length, activeCompetitorCount: active.length };
      break;
    }
  }

  snapshot.gameState = {
    ...snapshot.gameState,
    stateVersion: version,
    lastEventId: eventId,
    lastActorRole: (actorRole === 'participant' ? 'system' : actorRole),
    updatedAt: nowIso,
  };
  snapshot.systemControls = { ...snapshot.systemControls, updatedAt: nowIso };

  const event = makeEvent(eventType, snapshot, version, eventId, nowIso, (actorRole === 'participant' ? 'system' : actorRole), eventPayload);
  emitDemoSync(snapshot, event);
  return { event, snapshot };
}

export function resetDemoState() {
  const fresh = createSeedSnapshot();
  const event = makeEvent(
    'STATE_SNAPSHOT', fresh, fresh.gameState.stateVersion, demoId('evt'),
    new Date().toISOString(), 'system', { reason: 'demo_reset' },
  );
  emitDemoSync(fresh, event);
}

export function demoLogin(role: DemoRole, fullName: string, competitionId = DEMO_COMPETITION_ID) {
  const trimmed = fullName.trim() || (role === 'admin' ? 'Admin' : role === 'quizmaster' ? 'Quiz Master' : 'Guest');
  const session = {
    userId: demoId(`demo-${role}`),
    role,
    fullName: trimmed,
    competitionId,
    issuedAt: Date.now(),
  };
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(session));
    window.localStorage.setItem(DEMO_ROLE_KEY, role);
    if (role === 'audience' && !window.sessionStorage.getItem(AUDIENCE_JOINED_KEY)) {
      window.sessionStorage.setItem(AUDIENCE_JOINED_KEY, '1');
      publishDemoAction('AUDIENCE_JOINED', { delta: 1 }, 'system');
    }
    if (role === 'participant') {
      publishDemoAction('PARTICIPANT_JOINED', { fullName: trimmed }, 'participant');
    }
  }
  return session;
}

export function getDemoSession() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(DEMO_SESSION_KEY);
    return raw ? (JSON.parse(raw) as { userId: string; role: DemoRole; fullName: string; competitionId: string }) : null;
  } catch {
    return null;
  }
}

export function submitDemoAnswer(input: {
  questionId: string;
  answer: string;
  source: 'participant' | 'audience_play_along';
  competitionId?: string;
  fullName?: string;
  localId?: string;
  responseTimeMs?: number;
}) {
  const snapshot = clone(readDemoSnapshot());
  const question = snapshot.questions.find((q) => q.id === input.questionId) ?? snapshot.activeQuestion;
  if (!question) throw new Error('No active demo question');

  const graded = gradeAnswer({
    questionType: question.questionType,
    correctAnswer: question.correctAnswer,
    acceptedAliases: question.acceptedAliases,
    answer: input.answer,
    points: question.points,
    negativeMarkingEnabled: snapshot.activeSession.negativeMarkingEnabled,
    negativeMarkValue: snapshot.activeSession.negativeMarkValue,
  });

  const nowIso = new Date().toISOString();
  let participant = input.source === 'participant'
    ? snapshot.participants.find((p) => input.fullName && p.fullName.toLowerCase() === input.fullName.trim().toLowerCase())
      ?? snapshot.participants.find((p) => p.id === getDemoSession()?.userId)
      ?? null
    : null;
  if (input.source === 'participant' && !participant && input.fullName?.trim()) {
    const fullName = input.fullName.trim();
    participant = {
      id: demoId('participant'),
      competitionId: snapshot.competitionId,
      authUserId: null,
      fullName,
      branchChurch: 'Guest',
      profileImageUrl: avatar(fullName.split(/\s+/).map((n) => n[0]).slice(0,2).join('').toUpperCase() || 'P', '#0A08AB', '#0D0F0E'),
      status: 'active',
      passwordPhase: 'rehearsal',
      totalScore: 0,
      cumulativeCorrectResponseTimeMs: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    snapshot.participants = [...snapshot.participants, participant];
    snapshot.leaderboard = [...snapshot.leaderboard, {
      rank: snapshot.leaderboard.length + 1,
      participantId: participant.id,
      displayName: participant.fullName,
      branchChurch: participant.branchChurch,
      totalScore: 0,
      cumulativeCorrectResponseTimeMs: 0,
      correctCount: 0,
      isDisqualified: false,
    }];
  }

  if (participant) {
    const alreadyAnswered = snapshot.submissions.some(
      (s) => s.source === 'participant' && s.questionId === question.id && s.participantId === participant.id,
    );
    if (!alreadyAnswered) {
      participant.totalScore += graded.pointsAwarded;
      if (graded.isCorrect) participant.cumulativeCorrectResponseTimeMs += input.responseTimeMs ?? 1200;
      const entry = snapshot.leaderboard.find((l) => l.participantId === participant.id);
      if (entry) {
        entry.totalScore = participant.totalScore;
        entry.correctCount += graded.isCorrect ? 1 : 0;
        entry.cumulativeCorrectResponseTimeMs = participant.cumulativeCorrectResponseTimeMs;
      }
    }
  }

  snapshot.submissions.push({
    id: demoId('sub'),
    competitionId: snapshot.competitionId,
    sessionId: question.sessionId,
    questionId: question.id,
    participantId: participant?.id ?? 'demo-audience',
    source: input.source,
    answer: input.answer,
    normalizedAnswer: graded.normalizedAnswer,
    isCorrect: graded.isCorrect,
    pointsAwarded: graded.pointsAwarded,
    responseTimeMs: input.responseTimeMs ?? 1200,
    submittedAt: nowIso,
    acknowledgedAt: nowIso,
    status: 'confirmed',
  });

  const activeIds = new Set(snapshot.participants.filter((p) => p.status === 'active').map((p) => p.id));
  const answeredIds = new Set(
    snapshot.submissions
      .filter((s) => s.source === 'participant' && s.questionId === question.id && activeIds.has(s.participantId))
      .map((s) => s.participantId),
  );
  snapshot.tracker = {
    sessionId: question.sessionId,
    questionId: question.id,
    answeredCount: answeredIds.size,
    activeCompetitorCount: activeIds.size,
    allAnswered: activeIds.size > 0 && answeredIds.size === activeIds.size,
    updatedAt: nowIso,
  };

  const version = snapshot.gameState.stateVersion + 1;
  snapshot.gameState = {
    ...snapshot.gameState,
    stateVersion: version,
    lastEventId: demoId('evt'),
    lastActorRole: 'system',
    updatedAt: nowIso,
  };

  const event = makeEvent('TRACKER_UPDATED', snapshot, version, snapshot.gameState.lastEventId, nowIso, 'system', {
    questionId: question.id,
    answeredCount: answeredIds.size,
    activeCompetitorCount: activeIds.size,
  });
  emitDemoSync(snapshot, event);

  return {
    ok: true,
    demo: true,
    graded,
    tracker: snapshot.tracker,
  };
}

import { create } from 'zustand';
import { isConvexConfigured } from '@/lib/demo/mode';
import { persist } from 'zustand/middleware';
import type { GameState, SystemControls, Session, Question, SubmissionTracker, ParticipantProfile, LeaderboardEntry, ThemeName } from '@/types/domain';
import type { GameEvent } from '@/types/events';
import type { DemoSnapshot, SessionConfig, RapidFireState, ScoreAdjustment } from '@/lib/demo/localSyncAdapter';

interface LiveState {
  competitionId: string | null;
  gameState: GameState | null;
  systemControls: SystemControls | null;
  activeSession: Session | null;
  activeQuestion: Question | null;
  theme: ThemeName;
  demoParticipants: ParticipantProfile[];
  demoLeaderboard: LeaderboardEntry[];
  demoSessions: Session[];
  demoQuestions: Question[];
  demoAudienceCount: number;
  clockOffsetMs: number;
  rttMs: number;
  connectionStatus: 'live' | 'reconnecting' | 'offline';
  lastAppliedVersion: number;
  seenEventIds: string[];
  tracker: SubmissionTracker | null;
  pendingSubmissions: Array<{ localId: string; questionId: string; answer: string; responseTimeMs: number; status: 'pending'|'confirmed'|'failed' }>;
  showQrOnStage: boolean;
  stageLeaderboardVisible: boolean;
  audienceUrl: string | null;
  lastAnimation: { name: string; at: number } | null;
  introSpotlight: { paused: boolean; index: number };
  issueReports: Array<{ id: string; message: string; source: string; createdAt: string }>;
  sessionConfigs: Record<string, SessionConfig>;
  claimedNumbers: number[];
  rapidFire: RapidFireState;
  scoreAdjustments: ScoreAdjustment[];
  presenceCounts: { activeCompetitorCount: number; connectedAudienceCount: number };
  setCompetitionId: (id: string | null) => void;
  setConnectionStatus: (s: LiveState['connectionStatus']) => void;
  setClockOffset: (offsetMs: number, rttMs: number) => void;
  setSnapshot: (snap: { gameState: GameState; systemControls: SystemControls; session?: Session | null; question?: Question | null }) => void;
  hydrateDemoSnapshot: (snapshot: DemoSnapshot) => void;
  setIntroSpotlight: (next: Partial<{ paused: boolean; index: number }>) => void;
  addIssueReport: (report: { id: string; message: string; source: string; createdAt: string }) => void;
  applyEvent: (event: GameEvent) => void;
  queueSubmission: (s: LiveState['pendingSubmissions'][number]) => void;
  ackSubmission: (localId: string) => void;
  failSubmission: (localId: string) => void;
  setTracker: (t: SubmissionTracker) => void;
  setPresenceCounts: (counts: { activeCompetitorCount: number; connectedAudienceCount: number }) => void;
  setShowQrOnStage: (v: boolean, url?: string | null) => void;
}

const defaultControls = (competitionId: string): SystemControls => ({
  competitionId, participantSiteEnabled: true, quizmasterSiteEnabled: true, audienceSiteEnabled: true, stageSiteEnabled: true,
  globalClockEnabled: true, audienceVotingEnabled: true, audiencePlayAlongEnabled: true, audiencePredictionEnabled: true,
  audiencePredictionLocked: false, malpracticeReportingEnabled: true, qrJoinEnabled: true, participantSubmissionsEnabled: true,
  participantProfileEditEnabled: true, introVisibleFields: { fullName: true, branchChurch: true, school: true, occupationSkills: true, futureAmbition: true, spiritualAmbition: true, christianExperiences: true, factAboutMe: true, lifePhilosophy: true, profileImageUrl: true, dateOfBirth: false, email: false, phoneNumber: false },
  updatedAt: new Date().toISOString(),
});

export const useGameStore = create<LiveState>()(persist((set, get) => ({
  competitionId: null, gameState: null, systemControls: null, activeSession: null, activeQuestion: null,
  theme: 'standard', demoParticipants: [], demoLeaderboard: [], demoSessions: [], demoQuestions: [], demoAudienceCount: 0,
  clockOffsetMs: 0, rttMs: 0, connectionStatus: 'offline', lastAppliedVersion: 0, seenEventIds: [],
  tracker: null, pendingSubmissions: [], showQrOnStage: false, stageLeaderboardVisible: false, audienceUrl: null, lastAnimation: null, introSpotlight: { paused: false, index: 0 }, issueReports: [],
  sessionConfigs: {}, claimedNumbers: [], rapidFire: { running: false, endsAt: null, correct: 0, wrong: 0, skip: 0 }, scoreAdjustments: [],
  presenceCounts: { activeCompetitorCount: 0, connectedAudienceCount: 0 },
  setCompetitionId: (id) => set({ competitionId: id, systemControls: get().systemControls ?? (id ? defaultControls(id) : null) }),
  setConnectionStatus: (connectionStatus) => set({ connectionStatus }),
  setClockOffset: (clockOffsetMs, rttMs) => set({ clockOffsetMs, rttMs }),
  setSnapshot: ({ gameState, systemControls, session, question }) => set((s) => ({
    gameState, systemControls, activeSession: session ?? s.activeSession, activeQuestion: question ?? s.activeQuestion,
    lastAppliedVersion: Math.max(s.lastAppliedVersion, gameState.stateVersion || 0),
  })),
  hydrateDemoSnapshot: (snapshot) => set((s) => ({
    competitionId: snapshot.competitionId,
    gameState: snapshot.gameState,
    systemControls: snapshot.systemControls,
    activeSession: snapshot.activeSession,
    activeQuestion: snapshot.activeQuestion,
    theme: snapshot.theme,
    demoParticipants: snapshot.participants,
    demoLeaderboard: snapshot.leaderboard,
    demoSessions: snapshot.sessions,
    demoQuestions: snapshot.questions,
    demoAudienceCount: snapshot.audienceCount,
    tracker: snapshot.tracker,
    showQrOnStage: snapshot.showQrOnStage,
    stageLeaderboardVisible: Boolean(snapshot.stageLeaderboardVisible),
    audienceUrl: snapshot.audienceUrl,
    lastAnimation: snapshot.lastAnimation,
    introSpotlight: snapshot.introSpotlight ?? { paused: false, index: 0 },
    issueReports: snapshot.issueReports ?? [],
    sessionConfigs: snapshot.sessionConfigs ?? {},
    claimedNumbers: snapshot.claimedNumbers ?? [],
    rapidFire: snapshot.rapidFire ?? { running: false, endsAt: null, correct: 0, wrong: 0, skip: 0 },
    scoreAdjustments: snapshot.scoreAdjustments ?? [],
    presenceCounts: {
      activeCompetitorCount: snapshot.participants.filter((p) => p.status === 'active').length,
      connectedAudienceCount: snapshot.audienceCount,
    },
    connectionStatus: 'live',
    lastAppliedVersion: Math.max(s.lastAppliedVersion, snapshot.gameState.stateVersion || 0),
  })),
  applyEvent: (event) => {
    const s = get();
    if (s.seenEventIds.includes(event.eventId)) return;
    if (event.stateVersion <= s.lastAppliedVersion && event.type !== 'STATE_SNAPSHOT') return;
    const nextSeen = [...s.seenEventIds, event.eventId].slice(-200);
    const base: Partial<LiveState> = { lastAppliedVersion: Math.max(s.lastAppliedVersion, event.stateVersion), seenEventIds: nextSeen, connectionStatus: 'live' };
    switch (event.type) {
      case 'STATE_SNAPSHOT': {
        const snapshotPayload = event.payload as { stageLeaderboardVisible?: unknown };
        set({
          ...base,
          gameState: event.payload.gameState,
          systemControls: event.payload.systemControls,
          activeSession: event.payload.session ?? s.activeSession,
          activeQuestion: event.payload.question ?? s.activeQuestion,
          ...(typeof snapshotPayload.stageLeaderboardVisible === 'boolean'
            ? { stageLeaderboardVisible: snapshotPayload.stageLeaderboardVisible }
            : {}),
        });
        return;
      }
      case 'QUESTION_PUSHED':
        set({ ...base, gameState: event.payload.gameState, activeQuestion: event.payload.question });
        return;
      case 'TIMER_STARTED':
      case 'TIMER_STOPPED':
      case 'TIMER_STOPPED_REVEAL':
      case 'ANSWER_REVEALED':
      case 'NEXT_QUESTION':
      case 'SESSION_ENDED':
        set({ ...base, gameState: event.payload.gameState, activeQuestion: (event.type === 'ANSWER_REVEALED' || event.type === 'TIMER_STOPPED_REVEAL') ? { ...(s.activeQuestion as Question), correctAnswer: (event.payload as {correctAnswer?:string}).correctAnswer ?? (s.activeQuestion as Question | null)?.correctAnswer ?? '' } as Question : s.activeQuestion });
        return;
      case 'SYSTEM_CONTROLS_UPDATED':
      case 'KILL_SWITCH_UPDATED':
        set({ ...base, systemControls: event.payload.systemControls });
        return;
      case 'THEME_CHANGED':
        set({ ...base, theme: event.payload.theme, activeSession: s.activeSession });
        return;
      case 'TRACKER_UPDATED':
        set({ ...base, tracker: { sessionId: s.gameState?.sessionId || '', questionId: event.payload.questionId, answeredCount: event.payload.answeredCount, activeCompetitorCount: event.payload.activeCompetitorCount, allAnswered: event.payload.activeCompetitorCount > 0 && event.payload.answeredCount === event.payload.activeCompetitorCount, updatedAt: event.serverTs } });
        return;
      case 'QR_TOGGLED':
      case 'QR_MODAL_TOGGLED':
        set({ ...base, showQrOnStage: event.payload.showOnStage, audienceUrl: event.payload.audienceUrl });
        return;
      case 'ANIMATION_TRIGGERED':
      case 'STAGE_ANIMATION': {
        const payload = event.payload as { animation: string; introSpotlight?: { paused?: boolean; index?: number } };
        if (payload.animation === 'intro_spotlight_control' && payload.introSpotlight) {
          set({ ...base, introSpotlight: { ...s.introSpotlight, ...payload.introSpotlight } });
          return;
        }
        set({ ...base, lastAnimation: { name: payload.animation, at: Date.now() } });
        return;
      }
      case 'ROUND_60_SELF_PACE_UPDATED':
        set({ ...base, gameState: event.payload.gameState });
        return;
      case 'SUBMISSION_ACCEPTED':
        set({ ...base, pendingSubmissions: s.pendingSubmissions.map(p => p.localId === event.payload.submissionId ? { ...p, status: 'confirmed' } : p) });
        return;
      default:
        set(base);
    }
  },
  queueSubmission: (sub) => set((s) => ({ pendingSubmissions: [...s.pendingSubmissions.filter(p => p.localId !== sub.localId), sub] })),
  ackSubmission: (localId) => set((s) => ({ pendingSubmissions: s.pendingSubmissions.map(p => p.localId === localId ? { ...p, status: 'confirmed' } : p) })),
  failSubmission: (localId) => set((s) => ({ pendingSubmissions: s.pendingSubmissions.map(p => p.localId === localId ? { ...p, status: 'failed' } : p) })),
  setTracker: (tracker) => set({ tracker }),
  setPresenceCounts: (presenceCounts) => set({ presenceCounts }),
  setShowQrOnStage: (showQrOnStage, audienceUrl) => set((s) => ({ showQrOnStage, audienceUrl: audienceUrl ?? s.audienceUrl })),
  setIntroSpotlight: (next) => set((s) => ({ introSpotlight: { ...s.introSpotlight, ...next } })),
  addIssueReport: (report) => set((s) => ({ issueReports: [report, ...s.issueReports.filter((r) => r.id !== report.id)].slice(0, 20) })),
}), {
    name: 'afc-lna-live',
    ...(isConvexConfigured() ? {storage: {getItem: () => null, setItem: () => {}, removeItem: () => {}}} : {}),
    version: 2,
    partialize: (s) => ({
      competitionId: s.competitionId, gameState: s.gameState, systemControls: s.systemControls,
      activeSession: s.activeSession, activeQuestion: s.activeQuestion, theme: s.theme,
      lastAppliedVersion: s.lastAppliedVersion, pendingSubmissions: s.pendingSubmissions,
      clockOffsetMs: s.clockOffsetMs, showQrOnStage: s.showQrOnStage, audienceUrl: s.audienceUrl,
    }),
  }));



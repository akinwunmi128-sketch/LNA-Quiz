import type { GameState, SystemControls, Session, Question, ThemeName } from '@/types/domain';

export type GameEventType =
  | 'STATE_SNAPSHOT' | 'QUESTION_PUSHED' | 'TIMER_STARTED' | 'TIMER_STOPPED' | 'TIMER_STOPPED_REVEAL' | 'ANSWER_REVEALED'
  | 'NEXT_QUESTION' | 'TRACKER_UPDATED' | 'SUBMISSION_ACCEPTED' | 'SYSTEM_CONTROLS_UPDATED'
  | 'KILL_SWITCH_UPDATED' | 'THEME_CHANGED' | 'ANIMATION_TRIGGERED' | 'STAGE_ANIMATION' | 'QR_TOGGLED' | 'QR_MODAL_TOGGLED'
  | 'PREDICTION_LOCKED' | 'SESSION_ENDED' | 'ROUND_60_SELF_PACE_UPDATED';

export interface EventMeta {
  eventId: string; competitionId: string; stateVersion: number; serverTs: string;
  actorRole: 'admin' | 'quizmaster' | 'system'; actorId?: string | null;
}

export type GameEvent =
  | ({ type: 'STATE_SNAPSHOT' } & EventMeta & { payload: { gameState: GameState; systemControls: SystemControls; session?: Session | null; question?: Question | null } })
  | ({ type: 'QUESTION_PUSHED' } & EventMeta & { payload: { sessionId: string; question: Question; gameState: GameState } })
  | ({ type: 'TIMER_STARTED' } & EventMeta & { payload: { gameState: GameState } })
  | ({ type: 'TIMER_STOPPED' | 'TIMER_STOPPED_REVEAL' } & EventMeta & { payload: { gameState: GameState; reason: 'manual' | 'all_answered' | 'timeout'; correctAnswer?: string | null; explanation?: string | null } })
  | ({ type: 'ANSWER_REVEALED' } & EventMeta & { payload: { gameState: GameState; correctAnswer: string; explanation?: string | null } })
  | ({ type: 'NEXT_QUESTION' } & EventMeta & { payload: { gameState: GameState; nextQuestionId: string | null } })
  | ({ type: 'TRACKER_UPDATED' } & EventMeta & { payload: { questionId: string; answeredCount: number; activeCompetitorCount: number } })
  | ({ type: 'SUBMISSION_ACCEPTED' } & EventMeta & { payload: { submissionId: string; participantId: string; questionId: string; acknowledgedAt: string; isCorrect?: boolean; pointsAwarded?: number; source?: string } })
  | ({ type: 'SYSTEM_CONTROLS_UPDATED' | 'KILL_SWITCH_UPDATED' } & EventMeta & { payload: { systemControls: SystemControls; target?: string } })
  | ({ type: 'THEME_CHANGED' } & EventMeta & { payload: { theme: ThemeName } })
  | ({ type: 'ANIMATION_TRIGGERED' | 'STAGE_ANIMATION' } & EventMeta & { payload: { animation: 'confetti' | 'winner_reveal' | 'countdown_pulse' | 'stage_transition'; durationMs?: number } })
  | ({ type: 'QR_TOGGLED' | 'QR_MODAL_TOGGLED' } & EventMeta & { payload: { showOnStage: boolean; audienceUrl: string } })
  | ({ type: 'PREDICTION_LOCKED' } & EventMeta & { payload: { locked: boolean; lockedAt: string } })
  | ({ type: 'ROUND_60_SELF_PACE_UPDATED' } & EventMeta & { payload: { gameState: GameState; allowSelfAdvance: boolean } })
  | ({ type: 'SESSION_ENDED' } & EventMeta & { payload: { gameState: GameState } });

export type Role = 'participant' | 'audience' | 'quizmaster' | 'admin' | 'stage';
export type ThemeName = 'standard' | 'easter' | 'christmas';
export type SessionStatus = 'draft' | 'ready' | 'live' | 'paused' | 'ended';
export type QuestionStatus = 'idle' | 'active' | 'locked' | 'revealed';
export type QuestionType = 'multiple_choice' | 'fill_in_blank' | 'true_false';
export type AnswerType = 'options' | 'text_input' | 'boolean';
export type ParticipantStatus = 'active' | 'disqualified' | 'disconnected' | 'inactive';
export type PasswordPhase = 'rehearsal' | 'quiz_day';
export type SubmissionSource = 'participant' | 'audience_play_along';

export interface Competition {
  id: string; slug: string; name: string; description?: string | null; theme: ThemeName;
  activeSessionId: string | null; isPredictionLocked: boolean; createdAt: string; updatedAt: string;
}
export interface Session {
  id: string; competitionId: string; title: string; summary: string; rules: string;
  questionType: QuestionType; answerType: AnswerType; status: SessionStatus; orderIndex: number;
  countdownDurationSec: number; allowSelfAdvance: boolean; negativeMarkingEnabled: boolean;
  negativeMarkValue: number; defaultMcqPoints: number; defaultFillBlankPoints: number;
  defaultTrueFalsePoints: number; totalQuestions: number; startedAt?: string | null; endedAt?: string | null;
}
export interface QuestionOption { key: 'A'|'B'|'C'|'D'; text: string; }
export interface Question {
  id: string; sessionId: string; competitionId: string; orderIndex: number; prompt: string;
  questionType: QuestionType; answerType: AnswerType; options: QuestionOption[]; correctAnswer: string;
  acceptedAliases: string[]; points: number; timeLimitSec?: number | null; mediaUrl?: string | null;
  explanation?: string | null; isActive: boolean;
}
export interface ParticipantProfile {
  id: string; competitionId: string; authUserId?: string | null; fullName: string;
  dateOfBirth?: string | null; email?: string | null; phoneNumber?: string | null; branchChurch: string;
  christianExperiences?: string | null; school?: string | null; occupationSkills?: string | null;
  futureAmbition?: string | null; spiritualAmbition?: string | null; factAboutMe?: string | null;
  lifePhilosophy?: string | null; profileImageUrl?: string | null; profileImagePath?: string | null;
  status: ParticipantStatus; passwordPhase: PasswordPhase; totalScore: number;
  cumulativeCorrectResponseTimeMs: number; rank?: number | null; createdAt: string; updatedAt: string;
}
export interface IntroVisibleFields {
  fullName: boolean; branchChurch: boolean; school: boolean; occupationSkills: boolean;
  futureAmbition: boolean; spiritualAmbition: boolean; christianExperiences: boolean;
  factAboutMe: boolean; lifePhilosophy: boolean; profileImageUrl: boolean;
  dateOfBirth: boolean; email: boolean; phoneNumber: boolean;
}
export interface SystemControls {
  competitionId: string; participantSiteEnabled: boolean; quizmasterSiteEnabled: boolean;
  audienceSiteEnabled: boolean; stageSiteEnabled: boolean; globalClockEnabled: boolean;
  audienceVotingEnabled: boolean; audiencePlayAlongEnabled: boolean; audiencePredictionEnabled: boolean;
  audiencePredictionLocked: boolean; malpracticeReportingEnabled: boolean; qrJoinEnabled: boolean;
  participantSubmissionsEnabled: boolean; participantProfileEditEnabled: boolean;
  introVisibleFields: IntroVisibleFields; updatedAt: string; updatedBy?: string | null;
}
export type GamePhase = 'idle'|'session_ready'|'intro'|'question_active'|'locked'|'revealed'|'leaderboard'|'podium'|'paused';
export interface GameState {
  competitionId: string; sessionId: string | null; activeQuestionId: string | null; activeQuestionIndex: number | null;
  phase: GamePhase; timerEndTimestamp: string | null; timerDurationSec: number | null; timerRemainingMsAtStop: number | null;
  isTimerRunning: boolean; isAnswerReveal: boolean; acceptingSubmissions: boolean; allowSelfAdvance: boolean;
  stateVersion: number; lastEventId: string; lastActorRole: 'quizmaster'|'admin'|'system'; lastActorId?: string | null; updatedAt: string;
}
export interface Submission {
  id: string; competitionId: string; sessionId: string; questionId: string; participantId: string;
  source: SubmissionSource; answer: string; normalizedAnswer?: string | null; isCorrect?: boolean | null;
  pointsAwarded?: number | null; responseTimeMs: number; submittedAt: string; clientSubmittedAt?: string | null;
  acknowledgedAt?: string | null; status: 'pending'|'confirmed'|'rejected'|'overridden'; overrideReason?: string | null; overriddenBy?: string | null;
}
export interface SubmissionTracker {
  sessionId: string; questionId: string; answeredCount: number; activeCompetitorCount: number; allAnswered: boolean; updatedAt: string;
}
export interface LeaderboardEntry {
  rank: number; participantId: string; displayName: string; branchChurch?: string; totalScore: number;
  cumulativeCorrectResponseTimeMs: number; correctCount: number; isDisqualified: boolean;
}
export interface AudienceMember {
  id: string; competitionId: string; displayName: string; deviceFingerprintHash: string; sessionTokenHash: string;
  totalScore: number; cumulativeCorrectResponseTimeMs: number; createdAt: string; lastSeenAt: string;
}
export interface MalpracticeReport { id: string; competitionId: string; sessionId?: string|null; questionId?: string|null; audienceMemberId?: string|null; message?: string|null; createdAt: string; status: 'new'|'acknowledged'|'resolved'; }

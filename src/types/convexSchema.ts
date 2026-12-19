import type { GenericId } from "convex/values";

/**
 * Convex document interfaces expected by the AFC LNA Quiz frontend.
 * These mirror `convex/schema.ts` and use Convex naming conventions.
 *
 * Notes:
 * - `_id` is the Convex document id for the table.
 * - `_creationTime` is provided automatically by Convex.
 * - `timer_end_timestamp` is a server-authored UTC millisecond timestamp.
 * - `state_version` is monotonic and is the precedence key for live state.
 */

export type Id<TableName extends string> = GenericId<TableName>;

export type Role = "participant" | "audience" | "quizmaster" | "admin" | "stage";
export type ThemeName = "standard" | "easter" | "christmas";
export type SessionStatus = "draft" | "ready" | "live" | "paused" | "ended";
export type QuestionStatus = "idle" | "active" | "locked" | "revealed";
export type QuestionType = "multiple_choice" | "fill_in_blank" | "true_false";
export type AnswerType = "options" | "text_input" | "boolean";
export type ParticipantStatus = "active" | "disqualified" | "disconnected" | "inactive";
export type PasswordPhase = "rehearsal" | "quiz_day";
export type SubmissionSource = "participant" | "audience_play_along";
export type SubmissionStatus = "pending" | "confirmed" | "rejected" | "overridden";
export type GamePhase = "idle" | "session_ready" | "intro" | "question_active" | "locked" | "revealed" | "leaderboard" | "podium" | "paused";
export type ActorRole = "admin" | "quizmaster" | "system";

export interface QuestionOption {
  key: "A" | "B" | "C" | "D";
  text: string;
}

export interface IntroVisibleFields {
  fullName: boolean;
  branchChurch: boolean;
  school: boolean;
  occupationSkills: boolean;
  futureAmbition: boolean;
  spiritualAmbition: boolean;
  christianExperiences: boolean;
  factAboutMe: boolean;
  lifePhilosophy: boolean;
  profileImageUrl: boolean;
  dateOfBirth: boolean;
  email: boolean;
  phoneNumber: boolean;
}

export interface CompetitionDoc {
  _id: Id<"competitions">;
  _creationTime: number;
  slug: string;
  name: string;
  description?: string;
  theme: ThemeName;
  active_session_id?: Id<"sessions"> | null;
  is_prediction_locked: boolean;
  created_at: number;
  updated_at: number;
}

export interface SessionDoc {
  _id: Id<"sessions">;
  _creationTime: number;
  competition_id: Id<"competitions">;
  title: string;
  summary: string;
  rules: string;
  question_type: QuestionType;
  answer_type: AnswerType;
  status: SessionStatus;
  order_index: number;
  countdown_duration_sec: number;
  allow_self_advance: boolean;
  negative_marking_enabled: boolean;
  negative_mark_value: number;
  default_mcq_points: number;
  default_fill_blank_points: number;
  default_true_false_points: number;
  total_questions: number;
  started_at?: number | null;
  ended_at?: number | null;
}

export interface QuestionDoc {
  _id: Id<"questions">;
  _creationTime: number;
  competition_id: Id<"competitions">;
  session_id: Id<"sessions">;
  order_index: number;
  prompt: string;
  question_type: QuestionType;
  answer_type: AnswerType;
  options: QuestionOption[];
  correct_answer: string;
  accepted_aliases: string[];
  points: number;
  time_limit_sec?: number | null;
  media_url?: string | null;
  explanation?: string | null;
  is_active: boolean;
}

/** Auth/identity record (no secrets exposed to clients). */
export interface UserProfileDoc {
  _id: Id<"users_profile">;
  _creationTime: number;
  competition_id?: Id<"competitions"> | null;
  role: Role;
  full_name: string;
  email?: string;
  phone_number?: string;
  auth_subject?: string; // Convex auth subject / external auth id
  is_active: boolean;
  password_phase?: PasswordPhase; // participant phase gate
  created_at: number;
  updated_at: number;
}

/** Public-safe competitor bio/profile shown in intros and admin views. */
export interface ParticipantBioDoc {
  _id: Id<"participant_bios">;
  _creationTime: number;
  competition_id: Id<"competitions">;
  user_profile_id: Id<"users_profile">;
  full_name: string;
  date_of_birth?: string;
  email?: string;
  phone_number?: string;
  branch_church: string;
  christian_experiences?: string;
  school?: string;
  occupation_skills?: string;
  future_ambition?: string;
  spiritual_ambition?: string;
  fact_about_me?: string;
  life_philosophy?: string;
  profile_image_url?: string;
  profile_image_storage_id?: string;
  status: ParticipantStatus;
  total_score: number;
  cumulative_correct_response_time_ms: number;
  rank?: number | null;
  created_at: number;
  updated_at: number;
}

export interface SubmissionDoc {
  _id: Id<"submissions">;
  _creationTime: number;
  competition_id: Id<"competitions">;
  session_id: Id<"sessions">;
  question_id: Id<"questions">;
  participant_id: Id<"participant_bios">;
  source: SubmissionSource;
  answer: string;
  normalized_answer?: string;
  is_correct?: boolean;
  points_awarded?: number;
  response_time_ms: number;
  submitted_at: number; // server timestamp (ms)
  client_submitted_at?: number;
  acknowledged_at?: number;
  status: SubmissionStatus;
  override_reason?: string;
  overridden_by?: Id<"users_profile">;
}

export interface AudienceInteractionDoc {
  _id: Id<"audience_interactions">;
  _creationTime: number;
  competition_id: Id<"competitions">;
  session_id?: Id<"sessions">;
  question_id?: Id<"questions">;
  audience_member_id: string; // device/session-bound audience identity
  display_name?: string;
  kind: "join" | "play_along_answer" | "prediction" | "malpractice_report" | "heartbeat";
  answer?: string;
  is_correct?: boolean;
  points_awarded?: number;
  message?: string;
  created_at: number;
}

/**
 * Single authoritative live-state row per competition.
 * Server is the source of truth for timer end and version precedence.
 */
export interface GameStateDoc {
  _id: Id<"game_state">;
  _creationTime: number;
  competition_id: Id<"competitions">;
  session_id?: Id<"sessions"> | null;
  active_question_id?: Id<"questions"> | null;
  active_question_index?: number | null;
  phase: GamePhase;
  timer_end_timestamp?: number | null; // UTC ms, server-authored
  timer_duration_sec?: number | null;
  timer_remaining_ms_at_stop?: number | null;
  is_timer_running: boolean;
  is_answer_reveal: boolean;
  accepting_submissions: boolean;
  allow_self_advance: boolean;
  state_version: number; // monotonic; clients ignore stale versions
  last_event_id: string;
  last_actor_role: ActorRole;
  last_actor_id?: Id<"users_profile"> | null;
  updated_at: number;
}

export interface SystemControlsDoc {
  _id: Id<"system_controls">;
  _creationTime: number;
  competition_id: Id<"competitions">;
  participant_site_enabled: boolean;
  quizmaster_site_enabled: boolean;
  audience_site_enabled: boolean;
  stage_site_enabled: boolean;
  global_clock_enabled: boolean;
  audience_voting_enabled: boolean;
  audience_play_along_enabled: boolean;
  audience_prediction_enabled: boolean;
  audience_prediction_locked: boolean;
  malpractice_reporting_enabled: boolean;
  qr_join_enabled: boolean;
  participant_submissions_enabled: boolean;
  participant_profile_edit_enabled: boolean;
  intro_visible_fields: IntroVisibleFields;
  updated_at: number;
  updated_by?: Id<"users_profile"> | null;
}

/** Competitor-only X/Y tracker returned by queries (audience excluded). */
export interface CompetitorTracker {
  session_id: Id<"sessions"> | string;
  question_id: Id<"questions"> | string;
  answered_count: number;
  active_competitor_count: number;
  all_answered: boolean;
  updated_at: number;
}

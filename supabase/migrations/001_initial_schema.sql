-- AFC LNA Quiz App - initial schema
-- Requires: pgcrypto (gen_random_uuid), Supabase auth schema
create extension if not exists pgcrypto;

-- Enums
do $$ begin
  create type public.app_role as enum ('participant','audience','quizmaster','admin');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.theme_name as enum ('standard','easter','christmas');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.session_status as enum ('draft','ready','live','paused','ended');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.question_type as enum ('multiple_choice','fill_in_blank','true_false');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.answer_type as enum ('options','text_input','boolean');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.participant_status as enum ('active','disqualified','disconnected','inactive');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.password_phase as enum ('rehearsal','quiz_day');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.submission_source as enum ('participant','audience_play_along');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.submission_status as enum ('pending','confirmed','rejected','overridden');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.game_phase as enum ('idle','session_ready','intro','question_active','locked','revealed','leaderboard','podium','paused');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.actor_role as enum ('quizmaster','admin','system');
exception when duplicate_object then null; end $$;

-- Competitions (top-level event)
create table if not exists public.competitions (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text,
  theme public.theme_name not null default 'standard',
  active_session_id uuid null, -- FK added after sessions
  is_prediction_locked boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Sessions (rounds)
create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references public.competitions(id) on delete cascade,
  title text not null,
  summary text not null default '',
  rules text not null default '',
  question_type public.question_type not null default 'multiple_choice',
  answer_type public.answer_type not null default 'options',
  status public.session_status not null default 'draft',
  order_index int not null default 0,
  countdown_duration_sec int not null default 60 check (countdown_duration_sec between 5 and 3600),
  allow_self_advance boolean not null default false,
  negative_marking_enabled boolean not null default false,
  negative_mark_value numeric(10,2) not null default 0,
  default_mcq_points numeric(10,2) not null default 10,
  default_fill_blank_points numeric(10,2) not null default 15,
  default_true_false_points numeric(10,2) not null default 10,
  total_questions int not null default 0,
  started_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sessions_one_live_per_competition unique (competition_id, status) deferrable initially immediate
);
-- enforce single live session per competition via partial unique index (deferrable unique above is not sufficient)
drop index if exists sessions_one_live_per_competition_idx;
create unique index sessions_one_live_per_competition_idx on public.sessions (competition_id) where status = 'live';

alter table public.competitions
  add constraint competitions_active_session_fk
  foreign key (active_session_id) references public.sessions(id) on delete set null;

-- Questions
create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  competition_id uuid not null references public.competitions(id) on delete cascade,
  order_index int not null default 0,
  prompt text not null,
  question_type public.question_type not null,
  answer_type public.answer_type not null,
  options jsonb not null default '[]'::jsonb, -- [{key:"A",text:"..."},...]
  correct_answer text not null,
  accepted_aliases text[] not null default '{}',
  points numeric(10,2) not null default 10,
  time_limit_sec int check (time_limit_sec is null or time_limit_sec between 5 and 3600),
  media_url text,
  explanation text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Users profile (role mapping for auth users + display identity)
create table if not exists public.users_profile (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users(id) on delete cascade,
  role public.app_role not null,
  full_name text not null,
  email text,
  phone_number text,
  competition_id uuid references public.competitions(id) on delete set null, -- scope for quizmaster/participant when applicable
  is_active boolean not null default true,
  password_phase public.password_phase, -- participants only
  rehearsal_password_hint text, -- e.g. branch pastor name marker (never store plain password; auth handled via Supabase/Auth or app auth)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Participant bios (extended registration/profile; 1-1 with users_profile participant)
create table if not exists public.participant_bios (
  id uuid primary key default gen_random_uuid(),
  user_profile_id uuid not null unique references public.users_profile(id) on delete cascade,
  competition_id uuid not null references public.competitions(id) on delete cascade,
  date_of_birth date,
  branch_church text not null default '',
  christian_experiences text,
  school text,
  occupation_skills text,
  future_ambition text,
  spiritual_ambition text,
  fact_about_me text,
  life_philosophy text,
  profile_image_url text,
  profile_image_path text,
  status public.participant_status not null default 'active',
  total_score numeric(10,2) not null default 0,
  cumulative_correct_response_time_ms bigint not null default 0,
  rank int,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Submissions (competitor + audience play-along)
create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references public.competitions(id) on delete cascade,
  session_id uuid not null references public.sessions(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  participant_id uuid not null, -- users_profile.id (participant) or audience_interactions.id for play-along owner
  source public.submission_source not null default 'participant',
  answer text not null,
  normalized_answer text,
  is_correct boolean,
  points_awarded numeric(10,2),
  response_time_ms integer not null default 0 check (response_time_ms >= 0),
  submitted_at timestamptz not null default now(),
  client_submitted_at timestamptz,
  acknowledged_at timestamptz,
  status public.submission_status not null default 'confirmed',
  override_reason text,
  overridden_by uuid references auth.users(id) on delete set null,
  local_id text, -- client idempotency key
  created_at timestamptz not null default now(),
  unique (question_id, participant_id, source)
);

-- Audience interactions (join/votes/predictions/malpractice/play-along identity)
create table if not exists public.audience_interactions (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references public.competitions(id) on delete cascade,
  session_id uuid references public.sessions(id) on delete set null,
  audience_member_id uuid, -- stable audience identity (self ref via app logic) or null
  display_name text,
  device_fingerprint_hash text,
  session_token_hash text,
  interaction_type text not null check (interaction_type in ('join','support_vote','prediction','malpractice_report','play_along_answer')),
  target_participant_id uuid references public.users_profile(id) on delete set null,
  question_id uuid references public.questions(id) on delete set null,
  answer text,
  message text,
  points_awarded numeric(10,2),
  response_time_ms integer,
  is_correct boolean,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Game state (authoritative live snapshot per competition; one row per competition)
create table if not exists public.game_state (
  competition_id uuid primary key references public.competitions(id) on delete cascade,
  session_id uuid references public.sessions(id) on delete set null,
  active_question_id uuid references public.questions(id) on delete set null,
  active_question_index int,
  phase public.game_phase not null default 'idle',
  timer_end_timestamp timestamptz,
  timer_duration_sec int,
  timer_remaining_ms_at_stop int,
  is_timer_running boolean not null default false,
  is_answer_reveal boolean not null default false,
  accepting_submissions boolean not null default false,
  allow_self_advance boolean not null default false,
  state_version bigint not null default 0,
  last_event_id uuid,
  last_actor_role public.actor_role not null default 'system',
  last_actor_id uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

-- System controls (feature flags / kill switches per competition)
create table if not exists public.system_controls (
  competition_id uuid primary key references public.competitions(id) on delete cascade,
  participant_site_enabled boolean not null default true,
  quizmaster_site_enabled boolean not null default true,
  audience_site_enabled boolean not null default true,
  stage_site_enabled boolean not null default true,
  global_clock_enabled boolean not null default true,
  audience_voting_enabled boolean not null default true,
  audience_play_along_enabled boolean not null default true,
  audience_prediction_enabled boolean not null default true,
  audience_prediction_locked boolean not null default false,
  malpractice_reporting_enabled boolean not null default true,
  qr_join_enabled boolean not null default true,
  participant_submissions_enabled boolean not null default true,
  participant_profile_edit_enabled boolean not null default true,
  intro_visible_fields jsonb not null default '{"fullName":true,"branchChurch":true,"school":true,"occupationSkills":true,"futureAmbition":true,"spiritualAmbition":true,"christianExperiences":true,"factAboutMe":true,"lifePhilosophy":true,"profileImageUrl":true,"dateOfBirth":false,"email":false,"phoneNumber":false}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);

-- Indexes
create index if not exists idx_sessions_competition on public.sessions(competition_id);
create index if not exists idx_sessions_competition_status on public.sessions(competition_id, status);
create index if not exists idx_questions_session on public.questions(session_id);
create index if not exists idx_questions_competition on public.questions(competition_id);
create index if not exists idx_questions_session_order on public.questions(session_id, order_index);
create index if not exists idx_users_profile_auth on public.users_profile(auth_user_id);
create index if not exists idx_users_profile_role on public.users_profile(role);
create index if not exists idx_users_profile_competition on public.users_profile(competition_id);
create index if not exists idx_participant_bios_competition on public.participant_bios(competition_id);
create index if not exists idx_participant_bios_status on public.participant_bios(status);
create index if not exists idx_submissions_question on public.submissions(question_id);
create index if not exists idx_submissions_session on public.submissions(session_id);
create index if not exists idx_submissions_competition on public.submissions(competition_id);
create index if not exists idx_submissions_participant on public.submissions(participant_id);
create index if not exists idx_submissions_source on public.submissions(source);
create index if not exists idx_audience_interactions_competition on public.audience_interactions(competition_id);
create index if not exists idx_audience_interactions_type on public.audience_interactions(interaction_type);
create index if not exists idx_audience_interactions_device on public.audience_interactions(device_fingerprint_hash);
create index if not exists idx_audience_interactions_created on public.audience_interactions(created_at desc);
create index if not exists idx_game_state_session on public.game_state(session_id);

-- updated_at trigger
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end; $$;

do $$ begin
  create trigger trg_competitions_updated_at before update on public.competitions for each row execute function public.set_updated_at();
exception when duplicate_object then null; end $$;
do $$ begin
  create trigger trg_sessions_updated_at before update on public.sessions for each row execute function public.set_updated_at();
exception when duplicate_object then null; end $$;
do $$ begin
  create trigger trg_questions_updated_at before update on public.questions for each row execute function public.set_updated_at();
exception when duplicate_object then null; end $$;
do $$ begin
  create trigger trg_users_profile_updated_at before update on public.users_profile for each row execute function public.set_updated_at();
exception when duplicate_object then null; end $$;
do $$ begin
  create trigger trg_participant_bios_updated_at before update on public.participant_bios for each row execute function public.set_updated_at();
exception when duplicate_object then null; end $$;
do $$ begin
  create trigger trg_game_state_updated_at before update on public.game_state for each row execute function public.set_updated_at();
exception when duplicate_object then null; end $$;
do $$ begin
  create trigger trg_system_controls_updated_at before update on public.system_controls for each row execute function public.set_updated_at();
exception when duplicate_object then null; end $$;

-- Auto-create game_state + system_controls when a competition is created
create or replace function public.init_competition_state()
returns trigger language plpgsql security definer as $$
begin
  insert into public.game_state (competition_id) values (new.id) on conflict (competition_id) do nothing;
  insert into public.system_controls (competition_id) values (new.id) on conflict (competition_id) do nothing;
  return new;
end; $$;
drop trigger if exists trg_competition_init on public.competitions;
create trigger trg_competition_init after insert on public.competitions
for each row execute function public.init_competition_state();

-- Helper: is admin/quizmaster
create or replace function public.is_admin()
returns boolean language sql stable security definer as $$
  select exists (
    select 1 from public.users_profile up
    where up.auth_user_id = auth.uid() and up.role = 'admin' and up.is_active = true
  );
$$;

create or replace function public.is_quizmaster_or_admin()
returns boolean language sql stable security definer as $$
  select exists (
    select 1 from public.users_profile up
    where up.auth_user_id = auth.uid() and up.role in ('admin','quizmaster') and up.is_active = true
  );
$$;

-- RLS
alter table public.competitions enable row level security;
alter table public.sessions enable row level security;
alter table public.questions enable row level security;
alter table public.users_profile enable row level security;
alter table public.participant_bios enable row level security;
alter table public.submissions enable row level security;
alter table public.audience_interactions enable row level security;
alter table public.game_state enable row level security;
alter table public.system_controls enable row level security;

-- competitions
drop policy if exists "competitions_read_all" on public.competitions;
create policy "competitions_read_all" on public.competitions for select using (true);
drop policy if exists "competitions_admin_write" on public.competitions;
create policy "competitions_admin_write" on public.competitions for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "competitions_host_update" on public.competitions;
create policy "competitions_host_update" on public.competitions for update using (public.is_quizmaster_or_admin()) with check (public.is_quizmaster_or_admin());

-- sessions
drop policy if exists "sessions_read_all" on public.sessions;
create policy "sessions_read_all" on public.sessions for select using (true);
drop policy if exists "sessions_host_write" on public.sessions;
create policy "sessions_host_write" on public.sessions for all using (public.is_quizmaster_or_admin()) with check (public.is_quizmaster_or_admin());

-- questions: public can read non-sensitive fields via views in app; base table readable (answers protected by app-layer sanitization; tighten with view in prod)
drop policy if exists "questions_read_all" on public.questions;
create policy "questions_read_all" on public.questions for select using (true);
drop policy if exists "questions_host_write" on public.questions;
create policy "questions_host_write" on public.questions for all using (public.is_quizmaster_or_admin()) with check (public.is_quizmaster_or_admin());

-- users_profile
drop policy if exists "users_profile_self_read" on public.users_profile;
create policy "users_profile_self_read" on public.users_profile for select using (auth.uid() = auth_user_id or public.is_quizmaster_or_admin());
drop policy if exists "users_profile_self_update" on public.users_profile;
create policy "users_profile_self_update" on public.users_profile for update using (auth.uid() = auth_user_id or public.is_admin()) with check (auth.uid() = auth_user_id or public.is_admin());
drop policy if exists "users_profile_admin_insert" on public.users_profile;
create policy "users_profile_admin_insert" on public.users_profile for insert with check (public.is_admin() or auth.uid() = auth_user_id);
drop policy if exists "users_profile_admin_delete" on public.users_profile;
create policy "users_profile_admin_delete" on public.users_profile for delete using (public.is_admin());

-- participant_bios
drop policy if exists "participant_bios_read" on public.participant_bios;
create policy "participant_bios_read" on public.participant_bios for select using (
  public.is_quizmaster_or_admin()
  or exists (select 1 from public.users_profile up where up.id = participant_bios.user_profile_id and up.auth_user_id = auth.uid())
  or true -- public roster fields are sanitized at API/view layer; stage uses intro_visible_fields
);
drop policy if exists "participant_bios_self_update" on public.participant_bios;
create policy "participant_bios_self_update" on public.participant_bios for update using (
  public.is_admin() or exists (select 1 from public.users_profile up where up.id = participant_bios.user_profile_id and up.auth_user_id = auth.uid())
);
drop policy if exists "participant_bios_insert" on public.participant_bios;
create policy "participant_bios_insert" on public.participant_bios for insert with check (
  public.is_admin() or exists (select 1 from public.users_profile up where up.id = participant_bios.user_profile_id and up.auth_user_id = auth.uid())
);

-- submissions
drop policy if exists "submissions_read" on public.submissions;
create policy "submissions_read" on public.submissions for select using (true);
drop policy if exists "submissions_insert" on public.submissions;
create policy "submissions_insert" on public.submissions for insert with check (true); -- validated by RPC/app; anon allowed for audience play-along with rate limit
drop policy if exists "submissions_host_update" on public.submissions;
create policy "submissions_host_update" on public.submissions for update using (public.is_quizmaster_or_admin()) with check (public.is_quizmaster_or_admin());

-- audience_interactions
drop policy if exists "audience_interactions_read" on public.audience_interactions;
create policy "audience_interactions_read" on public.audience_interactions for select using (public.is_quizmaster_or_admin() or true);
drop policy if exists "audience_interactions_insert" on public.audience_interactions;
create policy "audience_interactions_insert" on public.audience_interactions for insert with check (true); -- rate-limited at edge/app layer
drop policy if exists "audience_interactions_host_update" on public.audience_interactions;
create policy "audience_interactions_host_update" on public.audience_interactions for update using (public.is_quizmaster_or_admin());

-- game_state
drop policy if exists "game_state_read" on public.game_state;
create policy "game_state_read" on public.game_state for select using (true);
drop policy if exists "game_state_host_write" on public.game_state;
create policy "game_state_host_write" on public.game_state for all using (public.is_quizmaster_or_admin()) with check (public.is_quizmaster_or_admin());

-- system_controls
drop policy if exists "system_controls_read" on public.system_controls;
create policy "system_controls_read" on public.system_controls for select using (true);
drop policy if exists "system_controls_admin_write" on public.system_controls;
create policy "system_controls_admin_write" on public.system_controls for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "system_controls_host_update" on public.system_controls;
create policy "system_controls_host_update" on public.system_controls for update using (public.is_quizmaster_or_admin()) with check (public.is_quizmaster_or_admin());

-- Realtime publication (idempotent)
do $$ begin
  alter publication supabase_realtime add table public.game_state;
exception when duplicate_object then null; when undefined_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.system_controls;
exception when duplicate_object then null; when undefined_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.submissions;
exception when duplicate_object then null; when undefined_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.audience_interactions;
exception when duplicate_object then null; when undefined_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.sessions;
exception when duplicate_object then null; when undefined_object then null; end $$;

-- Convenience view: competitor tracker per active question (competitors only)
create or replace view public.v_competitor_submission_tracker as
select
  q.competition_id,
  q.session_id,
  q.id as question_id,
  count(distinct pb.user_profile_id) filter (where pb.status = 'active') as active_competitor_count,
  count(distinct s.participant_id) filter (where s.source = 'participant' and pb2.status = 'active') as answered_count
from public.questions q
left join public.participant_bios pb on pb.competition_id = q.competition_id
left join public.submissions s on s.question_id = q.id and s.source = 'participant'
left join public.participant_bios pb2 on pb2.user_profile_id = s.participant_id and pb2.competition_id = q.competition_id
group by q.competition_id, q.session_id, q.id;

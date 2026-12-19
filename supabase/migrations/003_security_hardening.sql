-- 003_security_hardening.sql
-- Live-auditorium hardening: hide answer keys, lock sensitive tables, enforce server-only mutations.

-- 1) Helper for role checks (SECURITY DEFINER avoids recursive RLS issues)
create or replace function public.current_app_role()
returns text
language sql
stable
security definer
set search_path = public
as 
  select up.role::text
  from public.users_profile up
  where up.auth_user_id = auth.uid()
  limit 1;
;

revoke all on function public.current_app_role() from public;
grant execute on function public.current_app_role() to anon, authenticated, service_role;

-- 2) Hide answer keys until reveal
-- Remove direct column access from client roles (service_role bypasses privileges/RLS).
revoke select (correct_answer, accepted_aliases) on table public.questions from anon, authenticated;
grant select (correct_answer, accepted_aliases) on table public.questions to service_role;

-- Safe question view for clients: answer fields only visible for the active revealed question.
create or replace view public.questions_safe
with (security_invoker = on)
as
select
  q.id,
  q.competition_id,
  q.session_id,
  q.question_type,
  q.question_format,
  q.answer_type,
  q.prompt,
  q.options,
  q.media_url,
  q.points,
  q.time_limit_sec,
  q.order_index,
  q.explanation,
  q.is_active,
  q.created_by,
  q.created_at,
  q.updated_at,
  case
    when gs.is_answer_reveal = true and gs.active_question_id = q.id then q.correct_answer
    else null
  end as correct_answer,
  case
    when gs.is_answer_reveal = true and gs.active_question_id = q.id then q.accepted_aliases
    else '[]'::jsonb
  end as accepted_aliases
from public.questions q
left join public.game_state gs on gs.competition_id = q.competition_id;

grant select on public.questions_safe to anon, authenticated, service_role;

-- 3) users_profile: no direct client reads of sensitive columns/rows; only self or admin/quizmaster.
alter table public.users_profile enable row level security;
drop policy if exists "users_profile_select_self_admin" on public.users_profile;
drop policy if exists "users_profile_insert_admin" on public.users_profile;
drop policy if exists "users_profile_update_admin" on public.users_profile;
drop policy if exists "users_profile_delete_admin" on public.users_profile;
drop policy if exists "users_profile_block_client_writes" on public.users_profile;
drop policy if exists "users_profile_no_direct_select" on public.users_profile;

create policy "users_profile_select_self_admin" on public.users_profile
for select to authenticated
using (
  auth.uid() = auth_user_id
  or public.current_app_role() in ('admin', 'quizmaster')
);

-- No client inserts/updates/deletes (server uses service_role).
create policy "users_profile_block_client_writes" on public.users_profile
for all to anon, authenticated
using (false)
with check (false);

revoke select (password_hash, quiz_day_password_hash, audience_token_hash, device_fingerprint_hash) on table public.users_profile from anon, authenticated;
grant select (password_hash, quiz_day_password_hash, audience_token_hash, device_fingerprint_hash) on table public.users_profile to service_role;

-- 4) participant_bios: PII only visible to self or admin/quizmaster. Writes server-only.
alter table public.participant_bios enable row level security;
drop policy if exists "participant_bios_select_self_admin" on public.participant_bios;
drop policy if exists "participant_bios_client_write_block" on public.participant_bios;

create policy "participant_bios_select_self_admin" on public.participant_bios
for select to authenticated
using (
  public.current_app_role() in ('admin', 'quizmaster')
  or exists (
    select 1 from public.users_profile up
    where up.id = participant_bios.user_profile_id and up.auth_user_id = auth.uid()
  )
);

create policy "participant_bios_client_write_block" on public.participant_bios
for all to anon, authenticated
using (false)
with check (false);

-- 5) submissions: server-only mutations (prevents score/response_time tampering)
alter table public.submissions enable row level security;
drop policy if exists "submissions_select_own_or_admin" on public.submissions;
drop policy if exists "submissions_no_client_insert" on public.submissions;
drop policy if exists "submissions_no_client_update" on public.submissions;
drop policy if exists "submissions_no_client_delete" on public.submissions;

create policy "submissions_select_own_or_admin" on public.submissions
for select to authenticated
using (
  public.current_app_role() in ('admin', 'quizmaster')
  or exists (
    select 1 from public.users_profile up
    where up.id = submissions.participant_id and up.auth_user_id = auth.uid()
  )
);

create policy "submissions_no_client_insert" on public.submissions
for insert to anon, authenticated
with check (false);

create policy "submissions_no_client_update" on public.submissions
for update to anon, authenticated
using (false)
with check (false);

create policy "submissions_no_client_delete" on public.submissions
for delete to anon, authenticated
using (false);

-- 6) game_state & system_controls: readable by clients, writable only by service_role (server API)
alter table public.game_state enable row level security;
alter table public.system_controls enable row level security;
drop policy if exists "game_state_select_all" on public.game_state;
drop policy if exists "game_state_service_write_only" on public.game_state;
drop policy if exists "system_controls_select_all" on public.system_controls;
drop policy if exists "system_controls_service_write_only" on public.system_controls;

create policy "game_state_select_all" on public.game_state
for select to anon, authenticated
using (true);

create policy "game_state_service_write_only" on public.game_state
for all to anon, authenticated
using (false)
with check (false);

create policy "system_controls_select_all" on public.system_controls
for select to anon, authenticated
using (true);

create policy "system_controls_service_write_only" on public.system_controls
for all to anon, authenticated
using (false)
with check (false);

-- 7) audience_interactions: block direct client writes/reads (server/API only). 
alter table public.audience_interactions enable row level security;
drop policy if exists "audience_interactions_no_client_select" on public.audience_interactions;
drop policy if exists "audience_interactions_no_client_write" on public.audience_interactions;
create policy "audience_interactions_no_client_select" on public.audience_interactions
for select to anon, authenticated using (false);
create policy "audience_interactions_no_client_write" on public.audience_interactions
for all to anon, authenticated using (false) with check (false);

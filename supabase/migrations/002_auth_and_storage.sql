-- Auth support additions (safe to run after 001)
alter table public.users_profile add column if not exists password_hash text;
alter table public.users_profile add column if not exists branch_pastor_name text; -- rehearsal phase credential reference
alter table public.users_profile add column if not exists quiz_day_password_hash text;
alter table public.users_profile add column if not exists audience_token_hash text;
alter table public.users_profile add column if not exists device_fingerprint_hash text;

-- Storage bucket (run in Supabase SQL editor / dashboard as needed)
insert into storage.buckets (id, name, public)
values ('participant-avatars', 'participant-avatars', true)
on conflict (id) do nothing;

-- Storage policies (public read, authenticated/admin upload; tighten for production)
do  begin
  create policy "avatar public read" on storage.objects for select using (bucket_id = 'participant-avatars');
exception when duplicate_object then null; end ;
do  begin
  create policy "avatar authenticated upload" on storage.objects for insert with check (bucket_id = 'participant-avatars');
exception when duplicate_object then null; end ;
do  begin
  create policy "avatar authenticated update" on storage.objects for update using (bucket_id = 'participant-avatars');
exception when duplicate_object then null; end ;

-- ============================================================================
-- Student Health — 002 Row Level Security + storage policies
-- Run after 001_schema.sql
-- ============================================================================

alter table public.profiles                enable row level security;
alter table public.health_measurements     enable row level security;
alter table public.water_logs              enable row level security;
alter table public.exercise_logs           enable row level security;
alter table public.nutrition_logs          enable row level security;
alter table public.goals                   enable row level security;
alter table public.goal_checkins           enable row level security;
alter table public.challenges              enable row level security;
alter table public.challenge_participants  enable row level security;
alter table public.achievements            enable row level security;
alter table public.user_achievements       enable row level security;
alter table public.notifications           enable row level security;
alter table public.notification_preferences enable row level security;
alter table public.announcements           enable row level security;

-- ---------------------------------------------------------------- profiles
-- A student may read and update only their own profile. Admins do NOT get
-- blanket read access to profiles through the client: the admin directory is
-- served by the Express backend using the service role, exposing only safe
-- columns (name, student id, email, status, created_at).
create policy "profiles: read own"
  on public.profiles for select to authenticated
  using (auth.uid() = id);

create policy "profiles: update own"
  on public.profiles for update to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- ------------------------------------------------- personal health records
create policy "measurements: read own"
  on public.health_measurements for select to authenticated
  using (auth.uid() = user_id);
create policy "measurements: insert own"
  on public.health_measurements for insert to authenticated
  with check (auth.uid() = user_id);
create policy "measurements: update own"
  on public.health_measurements for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "measurements: delete own"
  on public.health_measurements for delete to authenticated
  using (auth.uid() = user_id);

create policy "water: read own"
  on public.water_logs for select to authenticated using (auth.uid() = user_id);
create policy "water: insert own"
  on public.water_logs for insert to authenticated with check (auth.uid() = user_id);
create policy "water: update own"
  on public.water_logs for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "water: delete own"
  on public.water_logs for delete to authenticated using (auth.uid() = user_id);

create policy "exercise: read own"
  on public.exercise_logs for select to authenticated using (auth.uid() = user_id);
create policy "exercise: insert own"
  on public.exercise_logs for insert to authenticated with check (auth.uid() = user_id);
create policy "exercise: update own"
  on public.exercise_logs for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "exercise: delete own"
  on public.exercise_logs for delete to authenticated using (auth.uid() = user_id);

create policy "nutrition: read own"
  on public.nutrition_logs for select to authenticated using (auth.uid() = user_id);
create policy "nutrition: insert own"
  on public.nutrition_logs for insert to authenticated with check (auth.uid() = user_id);
create policy "nutrition: update own"
  on public.nutrition_logs for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "nutrition: delete own"
  on public.nutrition_logs for delete to authenticated using (auth.uid() = user_id);

-- ---------------------------------------------------------------- goals
create policy "goals: read own"
  on public.goals for select to authenticated using (auth.uid() = user_id);
create policy "goals: insert own"
  on public.goals for insert to authenticated with check (auth.uid() = user_id);
create policy "goals: update own"
  on public.goals for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "goals: delete own"
  on public.goals for delete to authenticated using (auth.uid() = user_id);

create policy "checkins: read own"
  on public.goal_checkins for select to authenticated using (auth.uid() = user_id);
create policy "checkins: insert own"
  on public.goal_checkins for insert to authenticated
  with check (
    auth.uid() = user_id
    and exists (select 1 from public.goals g where g.id = goal_id and g.user_id = auth.uid())
  );
create policy "checkins: delete own"
  on public.goal_checkins for delete to authenticated using (auth.uid() = user_id);

-- ---------------------------------------------------------------- challenges
-- Students see only published challenges. Admins manage everything.
create policy "challenges: read published"
  on public.challenges for select to authenticated
  using (status = 'published' or public.is_admin());

create policy "challenges: admin insert"
  on public.challenges for insert to authenticated
  with check (public.is_admin());
create policy "challenges: admin update"
  on public.challenges for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "challenges: admin delete"
  on public.challenges for delete to authenticated
  using (public.is_admin());

create policy "participation: read own or admin"
  on public.challenge_participants for select to authenticated
  using (auth.uid() = user_id or public.is_admin());

create policy "participation: join published challenge"
  on public.challenge_participants for insert to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.challenges c
      where c.id = challenge_id
        and c.status = 'published'
        and current_date between c.start_date and c.end_date
    )
  );

-- Progress and completion are written by the API with the service role after it
-- recomputes the student's real logged activity. Students intentionally cannot
-- update their own participation row, so completion cannot be faked from the
-- browser with the public anon key.
create policy "participation: leave own"
  on public.challenge_participants for delete to authenticated
  using (auth.uid() = user_id);

-- ---------------------------------------------------------------- achievements
create policy "achievements: read catalog"
  on public.achievements for select to authenticated using (true);

create policy "user achievements: read own"
  on public.user_achievements for select to authenticated using (auth.uid() = user_id);

-- ---------------------------------------------------------------- notifications
create policy "notifications: read own"
  on public.notifications for select to authenticated using (auth.uid() = user_id);
create policy "notifications: insert own"
  on public.notifications for insert to authenticated with check (auth.uid() = user_id);
create policy "notifications: update own"
  on public.notifications for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "notifications: delete own"
  on public.notifications for delete to authenticated using (auth.uid() = user_id);

create policy "preferences: read own"
  on public.notification_preferences for select to authenticated using (auth.uid() = user_id);
create policy "preferences: insert own"
  on public.notification_preferences for insert to authenticated with check (auth.uid() = user_id);
create policy "preferences: update own"
  on public.notification_preferences for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------- announcements
create policy "announcements: read published"
  on public.announcements for select to authenticated
  using (status = 'published' or public.is_admin());

create policy "announcements: admin insert"
  on public.announcements for insert to authenticated with check (public.is_admin());
create policy "announcements: admin update"
  on public.announcements for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "announcements: admin delete"
  on public.announcements for delete to authenticated using (public.is_admin());

-- ---------------------------------------------------------------- storage
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

create policy "avatars: public read"
  on storage.objects for select
  using (bucket_id = 'avatars');

create policy "avatars: user upload"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "avatars: user update"
  on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "avatars: user delete"
  on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

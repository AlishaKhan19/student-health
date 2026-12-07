-- ============================================================================
-- Student Health — 001 core schema
-- Run this file first in the Supabase SQL editor.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------- enums
create type public.user_role            as enum ('student', 'admin');
create type public.account_status       as enum ('active', 'suspended');
create type public.meal_type            as enum ('breakfast', 'lunch', 'dinner', 'snack');
create type public.goal_metric          as enum ('water', 'exercise', 'weight', 'habit');
create type public.goal_frequency       as enum ('daily', 'weekly', 'once');
create type public.goal_status          as enum ('active', 'completed', 'archived');
create type public.challenge_metric     as enum ('water', 'exercise', 'habit', 'logging');
create type public.challenge_status     as enum ('draft', 'published', 'inactive');
create type public.participation_status as enum ('active', 'completed', 'abandoned');
create type public.notification_type    as enum (
  'water', 'exercise', 'daily_log', 'goal_deadline', 'challenge', 'announcement', 'system'
);
create type public.announcement_status  as enum ('draft', 'published');

-- ---------------------------------------------------------------- helpers
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------- profiles
create table public.profiles (
  id               uuid primary key references auth.users (id) on delete cascade,
  full_name        text not null check (char_length(trim(full_name)) between 2 and 120),
  student_id       text not null unique check (char_length(student_id) between 2 and 40),
  university_email text not null unique,
  role             public.user_role not null default 'student',
  avatar_url       text,
  date_of_birth    date check (date_of_birth is null or date_of_birth between '1900-01-01' and current_date),
  height_cm        numeric(5, 1) check (height_cm is null or height_cm between 50 and 260),
  status           public.account_status not null default 'active',
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

comment on column public.profiles.role is
  'Server-controlled role. Clients can never change their own role or status.';

create index profiles_role_idx on public.profiles (role);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Only the service role may change role/status. Regular users may not.
create or replace function public.protect_profile_privileges()
returns trigger
language plpgsql
as $$
begin
  if auth.uid() is not null then
    if new.role is distinct from old.role then
      raise exception 'You are not allowed to change a role.' using errcode = '42501';
    end if;
    if new.status is distinct from old.status then
      raise exception 'You are not allowed to change an account status.' using errcode = '42501';
    end if;
    if new.student_id is distinct from old.student_id then
      raise exception 'You are not allowed to change a student ID.' using errcode = '42501';
    end if;
    if new.university_email is distinct from old.university_email then
      raise exception 'You are not allowed to change a university email.' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create trigger profiles_protect_privileges
  before update on public.profiles
  for each row execute function public.protect_profile_privileges();

-- Auto-create a profile when a user signs up through Supabase Auth.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, student_id, university_email)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(coalesce(new.email, 'student'), '@', 1)),
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'student_id'), ''), 'STU-' || left(new.id::text, 8)),
    coalesce(new.email, '')
  )
  on conflict (id) do nothing;

  insert into public.notification_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Used by RLS policies. SECURITY DEFINER so it can read profiles safely.
create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and status = 'active'
  );
$$;

-- ---------------------------------------------------------------- health
create table public.health_measurements (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  height_cm   numeric(5, 1) not null check (height_cm between 50 and 260),
  weight_kg   numeric(5, 1) not null check (weight_kg between 20 and 400),
  bmi         numeric(5, 2) generated always as (
                round(weight_kg / ((height_cm / 100.0) * (height_cm / 100.0)), 2)
              ) stored,
  measured_on date not null default current_date,
  created_at  timestamptz not null default now(),
  unique (user_id, measured_on)
);

create index health_measurements_user_date_idx
  on public.health_measurements (user_id, measured_on desc);

create table public.water_logs (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  amount_ml  integer not null check (amount_ml between 10 and 5000),
  logged_at  timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index water_logs_user_time_idx on public.water_logs (user_id, logged_at desc);

create table public.exercise_logs (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references public.profiles (id) on delete cascade,
  exercise_type    text not null check (char_length(exercise_type) between 2 and 80),
  duration_minutes integer not null check (duration_minutes between 1 and 600),
  performed_at     timestamptz not null default now(),
  notes            text check (notes is null or char_length(notes) <= 500),
  created_at       timestamptz not null default now()
);

create index exercise_logs_user_time_idx on public.exercise_logs (user_id, performed_at desc);

create table public.nutrition_logs (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references public.profiles (id) on delete cascade,
  meal_type         public.meal_type not null,
  description       text not null check (char_length(description) between 2 and 300),
  calories_estimate integer check (calories_estimate is null or calories_estimate between 0 and 5000),
  logged_at         timestamptz not null default now(),
  created_at        timestamptz not null default now()
);

create index nutrition_logs_user_time_idx on public.nutrition_logs (user_id, logged_at desc);

-- ---------------------------------------------------------------- goals
create table public.goals (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles (id) on delete cascade,
  title        text not null check (char_length(title) between 3 and 120),
  metric       public.goal_metric not null,
  target_value numeric(6, 1) not null,
  frequency    public.goal_frequency not null default 'daily',
  deadline     date,
  status       public.goal_status not null default 'active',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint goals_safe_target check (
    (metric = 'water'    and target_value between 500 and 5000)  -- ml per period
    or (metric = 'exercise' and target_value between 5 and 300) -- minutes per period
    or (metric = 'weight'   and target_value between 20 and 400)
    or (metric = 'habit'    and target_value between 1 and 31)
  )
);

create index goals_user_idx on public.goals (user_id, status);

create trigger goals_set_updated_at
  before update on public.goals
  for each row execute function public.set_updated_at();

create table public.goal_checkins (
  id           uuid primary key default gen_random_uuid(),
  goal_id      uuid not null references public.goals (id) on delete cascade,
  user_id      uuid not null references public.profiles (id) on delete cascade,
  completed_on date not null default current_date,
  value        numeric(6, 1),
  created_at   timestamptz not null default now(),
  unique (goal_id, completed_on)
);

create index goal_checkins_user_date_idx on public.goal_checkins (user_id, completed_on desc);

-- ---------------------------------------------------------------- challenges
create table public.challenges (
  id              uuid primary key default gen_random_uuid(),
  title           text not null check (char_length(title) between 3 and 120),
  description     text not null check (char_length(description) between 10 and 1000),
  metric          public.challenge_metric not null,
  threshold_value numeric(6, 1),
  duration_days   integer not null check (duration_days between 1 and 90),
  start_date      date not null,
  end_date        date not null,
  status          public.challenge_status not null default 'draft',
  created_by      uuid references public.profiles (id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint challenges_dates check (end_date >= start_date),
  constraint challenges_threshold check (
    (metric in ('habit', 'logging')) or threshold_value is not null
  )
);

create index challenges_status_idx on public.challenges (status, start_date desc);

create trigger challenges_set_updated_at
  before update on public.challenges
  for each row execute function public.set_updated_at();

create table public.challenge_participants (
  id             uuid primary key default gen_random_uuid(),
  challenge_id   uuid not null references public.challenges (id) on delete cascade,
  user_id        uuid not null references public.profiles (id) on delete cascade,
  progress_value numeric(6, 1) not null default 0,
  status         public.participation_status not null default 'active',
  joined_at      timestamptz not null default now(),
  completed_at   timestamptz,
  unique (challenge_id, user_id)
);

create index challenge_participants_user_idx
  on public.challenge_participants (user_id, status);

-- ---------------------------------------------------------------- achievements
create table public.achievements (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique,
  name        text not null,
  description text not null,
  icon        text not null default 'award',
  created_at  timestamptz not null default now()
);

create table public.user_achievements (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.profiles (id) on delete cascade,
  achievement_id uuid not null references public.achievements (id) on delete cascade,
  earned_at      timestamptz not null default now(),
  unique (user_id, achievement_id)
);

-- ---------------------------------------------------------------- notifications
create table public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  type       public.notification_type not null default 'system',
  title      text not null check (char_length(title) between 1 and 160),
  body       text not null check (char_length(body) between 1 and 1000),
  link       text,
  read_at    timestamptz,
  created_at timestamptz not null default now()
);

create index notifications_user_created_idx
  on public.notifications (user_id, created_at desc);

create table public.notification_preferences (
  user_id             uuid primary key references public.profiles (id) on delete cascade,
  water_reminders     boolean not null default true,
  exercise_reminders  boolean not null default true,
  daily_log_reminders boolean not null default true,
  goal_deadlines      boolean not null default true,
  challenge_updates   boolean not null default true,
  announcements       boolean not null default true,
  updated_at          timestamptz not null default now()
);

create trigger notification_preferences_set_updated_at
  before update on public.notification_preferences
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------- announcements
create table public.announcements (
  id           uuid primary key default gen_random_uuid(),
  title        text not null check (char_length(title) between 3 and 160),
  body         text not null check (char_length(body) between 3 and 4000),
  status       public.announcement_status not null default 'draft',
  author_id    uuid references public.profiles (id) on delete set null,
  published_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index announcements_status_idx on public.announcements (status, published_at desc);

create trigger announcements_set_updated_at
  before update on public.announcements
  for each row execute function public.set_updated_at();

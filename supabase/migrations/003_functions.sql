-- ============================================================================
-- Student Health — 003 aggregate functions for the admin dashboard
-- Run after 002_rls.sql
--
-- These functions are SECURITY DEFINER and only granted to service_role.
-- They return aggregates only — never individual health rows — so admins
-- cannot read sensitive student data through this path.
-- ============================================================================

create or replace function public.admin_overview()
returns jsonb
language sql
security definer
stable
set search_path = public
as $$
  with activity_users as (
    select user_id from public.water_logs where logged_at >= now() - interval '30 days'
    union
    select user_id from public.exercise_logs where performed_at >= now() - interval '30 days'
    union
    select user_id from public.nutrition_logs where logged_at >= now() - interval '30 days'
    union
    select user_id from public.goal_checkins where completed_on >= current_date - 30
  ),
  registrations as (
    select date(created_at) as day, count(*)::int as count
    from public.profiles
    where role = 'student' and created_at >= now() - interval '30 days'
    group by 1
    order by 1
  ),
  challenge_stats as (
    select
      c.id,
      c.title,
      c.status,
      count(p.id)::int as participants,
      count(p.id) filter (where p.status = 'completed')::int as completions
    from public.challenges c
    left join public.challenge_participants p on p.challenge_id = c.id
    group by c.id, c.title, c.status
    order by c.status, c.title
  )
  select jsonb_build_object(
    'totalStudents', (select count(*) from public.profiles where role = 'student'),
    'activeStudents', (select count(*) from activity_users),
    'challengeParticipants',
      (select count(distinct user_id) from public.challenge_participants),
    'monthlyLogs', (
      (select count(*) from public.water_logs where logged_at >= now() - interval '30 days')
      + (select count(*) from public.exercise_logs where performed_at >= now() - interval '30 days')
      + (select count(*) from public.nutrition_logs where logged_at >= now() - interval '30 days')
    ),
    'waterTotalMl', coalesce((select sum(amount_ml) from public.water_logs
                              where logged_at >= now() - interval '30 days'), 0),
    'exerciseMinutes', coalesce((select sum(duration_minutes) from public.exercise_logs
                                 where performed_at >= now() - interval '30 days'), 0),
    'goalsTotal', (select count(*) from public.goals),
    'goalsCompleted', (select count(*) from public.goals where status = 'completed'),
    'totalChallenges', (select count(*) from public.challenges),
    'publishedChallenges', (select count(*) from public.challenges where status = 'published'),
    'registrations', (select coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb) from registrations r),
    'challenges', (select coalesce(jsonb_agg(to_jsonb(cs)), '[]'::jsonb) from challenge_stats cs)
  );
$$;

revoke all on function public.admin_overview() from public;
revoke all on function public.admin_overview() from anon;
revoke all on function public.admin_overview() from authenticated;
grant execute on function public.admin_overview() to service_role;

-- Aggregate report numbers for a date window (used by admin reports page).
create or replace function public.admin_report(p_from date, p_to date)
returns jsonb
language sql
security definer
stable
set search_path = public
as $$
  with totals as (
    select
      coalesce(sum(amount_ml), 0) as water_ml,
      count(*)::int as water_entries
    from public.water_logs
    where logged_at >= p_from and logged_at < (p_to + 1)
  ),
  ex as (
    select coalesce(sum(duration_minutes), 0) as minutes, count(*)::int as entries
    from public.exercise_logs
    where performed_at >= p_from and performed_at < (p_to + 1)
  ),
  meals as (
    select count(*)::int as entries
    from public.nutrition_logs
    where logged_at >= p_from and logged_at < (p_to + 1)
  ),
  chall as (
    select
      count(*)::int as joins,
      count(*) filter (where status = 'completed')::int as completions
    from public.challenge_participants
    where joined_at >= p_from and joined_at < (p_to + 1)
  ),
  goals_done as (
    select count(*)::int as count
    from public.goals
    where status = 'completed' and updated_at >= p_from and updated_at < (p_to + 1)
  ),
  daily_users as (
    select date(logged_at) as day, count(distinct user_id)::int as users
    from public.water_logs
    where logged_at >= p_from and logged_at < (p_to + 1)
    group by 1
  ),
  -- Distinct students with any logged activity in the window. Kept separate
  -- from daily_users because that CTE only exposes per-day counts.
  active_users as (
    select user_id from public.water_logs
      where logged_at >= p_from and logged_at < (p_to + 1)
    union
    select user_id from public.exercise_logs
      where performed_at >= p_from and performed_at < (p_to + 1)
    union
    select user_id from public.nutrition_logs
      where logged_at >= p_from and logged_at < (p_to + 1)
    union
    select user_id from public.goal_checkins
      where completed_on >= p_from and completed_on <= p_to
  )
  select jsonb_build_object(
    'from', p_from,
    'to', p_to,
    'waterMl', (select water_ml from totals),
    'waterEntries', (select water_entries from totals),
    'exerciseMinutes', (select minutes from ex),
    'exerciseEntries', (select entries from ex),
    'mealEntries', (select entries from meals),
    'challengeJoins', (select joins from chall),
    'challengeCompletions', (select completions from chall),
    'goalsCompleted', (select count from goals_done),
    'activeUsers', (select count(*) from active_users),
    'dailyActiveUsers', (
      select coalesce(jsonb_agg(jsonb_build_object('date', day, 'count', users) order by day), '[]'::jsonb)
      from daily_users
    )
  );
$$;

revoke all on function public.admin_report(date, date) from public;
revoke all on function public.admin_report(date, date) from anon;
revoke all on function public.admin_report(date, date) from authenticated;
grant execute on function public.admin_report(date, date) to service_role;

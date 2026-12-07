-- ============================================================================
-- Student Health — seed data
-- Run after 003_functions.sql.
--
-- This seeds reference data (the achievement catalogue) and three example
-- wellness challenges so the Challenges screen is not empty on a fresh
-- install. These are real rows in the database — not fake dashboard stats —
-- and an admin can edit, deactivate or delete them.
-- ============================================================================

insert into public.achievements (code, name, description, icon)
values
  ('first_step',      'First Step',        'Recorded your first health entry.',                    'footprints'),
  ('hydration_hero',  'Hydration Hero',    'Logged water on 7 different days.',                    'droplets'),
  ('move_more',       'Move More',         'Exercised on 5 different days.',                       'activity'),
  ('goal_getter',     'Goal Getter',       'Completed your first personal goal.',                  'target'),
  ('challenger',      'Challenger',        'Completed your first wellness challenge.',             'trophy'),
  ('consistent_week', 'Consistent Week',   'Completed 10 habit check-ins.',                        'calendar-check'),
  ('mindful_eater',   'Mindful Eater',     'Logged 10 meals to build awareness of your nutrition.', 'salad')
on conflict (code) do nothing;

-- Example challenges. Dates are relative to install time so they are joinable.
insert into public.challenges (title, description, metric, threshold_value, duration_days, start_date, end_date, status)
select
  'Seven-Day Hydration Challenge',
  'Drink at least 2 litres of water a day for seven days. Log your water daily to track progress. Hydration supports concentration, energy and physical recovery — increase your intake gradually.',
  'water', 2000, 7, current_date - 1, current_date + 6, 'published'
where not exists (select 1 from public.challenges where title = 'Seven-Day Hydration Challenge');

insert into public.challenges (title, description, metric, threshold_value, duration_days, start_date, end_date, status)
select
  'Weekly Exercise Challenge',
  'Move for at least 30 minutes on five days this week. Any activity counts: walking, cycling, gym, sport or a home workout. Rest days are part of a healthy routine.',
  'exercise', 30, 7, current_date - 2, current_date + 5, 'published'
where not exists (select 1 from public.challenges where title = 'Weekly Exercise Challenge');

insert into public.challenges (title, description, metric, threshold_value, duration_days, start_date, end_date, status)
select
  'Daily Habit Consistency Challenge',
  'Check in with a personal habit goal on five days to build consistency. Small, repeatable actions beat intense bursts.',
  'habit', null, 7, current_date - 1, current_date + 6, 'published'
where not exists (select 1 from public.challenges where title = 'Daily Habit Consistency Challenge');

import { adminDb } from '../config/supabase.js';

const LOOKBACK_DAYS = 120;

interface AchievedCode {
  code: string;
  name: string;
}

/**
 * Awards achievement badges based on real recorded activity.
 *
 * Only inserts when a badge is newly earned. Returns the newly earned badges so
 * the caller can surface a notification.
 */
export async function evaluateAchievements(userId: string): Promise<AchievedCode[]> {
  const since = new Date(Date.now() - LOOKBACK_DAYS * 86_400_000).toISOString();

  const [water, exercise, meals, goals, checkins, participations, measurements] = await Promise.all([
    adminDb.from('water_logs').select('logged_at').eq('user_id', userId).gte('logged_at', since),
    adminDb.from('exercise_logs').select('performed_at').eq('user_id', userId).gte('performed_at', since),
    adminDb.from('nutrition_logs').select('logged_at').eq('user_id', userId).gte('logged_at', since),
    adminDb.from('goals').select('status').eq('user_id', userId),
    adminDb.from('goal_checkins').select('completed_on').eq('user_id', userId).gte('completed_on', since.slice(0, 10)),
    adminDb.from('challenge_participants').select('status').eq('user_id', userId),
    adminDb.from('health_measurements').select('measured_on').eq('user_id', userId),
  ]);

  const waterDays = new Set((water.data ?? []).map((r) => String(r.logged_at).slice(0, 10)));
  const exerciseDays = new Set((exercise.data ?? []).map((r) => String(r.performed_at).slice(0, 10)));
  const checkinCount = (checkins.data ?? []).length;
  const completedGoals = (goals.data ?? []).filter((g) => g.status === 'completed').length;
  const completedChallenges = (participations.data ?? []).filter((p) => p.status === 'completed').length;
  const mealCount = (meals.data ?? []).length;

  const anyActivity =
    waterDays.size + exerciseDays.size + mealCount + (measurements.data ?? []).length + checkinCount > 0;

  const codes: string[] = [];
  if (anyActivity) codes.push('first_step');
  if (waterDays.size >= 7) codes.push('hydration_hero');
  if (exerciseDays.size >= 5) codes.push('move_more');
  if (completedGoals >= 1) codes.push('goal_getter');
  if (completedChallenges >= 1) codes.push('challenger');
  if (checkinCount >= 10) codes.push('consistent_week');
  if (mealCount >= 10) codes.push('mindful_eater');

  if (codes.length === 0) return [];

  const [{ data: catalog }, { data: existing }] = await Promise.all([
    adminDb.from('achievements').select('id, code, name').in('code', codes),
    adminDb.from('user_achievements').select('achievement_id').eq('user_id', userId),
  ]);

  if (!catalog || catalog.length === 0) return [];

  const owned = new Set((existing ?? []).map((row) => row.achievement_id as string));
  const fresh = catalog.filter((row) => !owned.has(row.id as string));
  if (fresh.length === 0) return [];

  await adminDb
    .from('user_achievements')
    .upsert(
      fresh.map((row) => ({ user_id: userId, achievement_id: row.id })),
      { onConflict: 'user_id,achievement_id', ignoreDuplicates: true },
    );

  for (const badge of fresh) {
    await adminDb.from('notifications').insert({
      user_id: userId,
      type: 'system',
      title: `Badge unlocked: ${badge.name}`,
      body: 'Keep going — your consistency earned a new achievement badge.',
      link: '/app/achievements',
    });
  }

  return fresh.map((row) => ({ code: row.code as string, name: row.name as string }));
}

import type { SupabaseClient } from '@supabase/supabase-js';
import {
  addDaysKey,
  daysBetweenKeys,
  localDateKey,
  localDayStart,
  todayKey,
} from '../utils/day.js';

export interface ChallengeRow {
  id: string;
  title: string;
  description: string;
  metric: 'water' | 'exercise' | 'habit' | 'logging';
  threshold_value: number | string | null;
  duration_days: number;
  start_date: string;
  end_date: string;
  status: 'draft' | 'published' | 'inactive';
}

export interface ChallengeProgress {
  progress: number;
  targetDays: number;
  windowDays: number;
  completed: boolean;
}

const EMPTY: ChallengeProgress = { progress: 0, targetDays: 0, windowDays: 0, completed: false };

/**
 * Counts the number of days inside the challenge window (limited to the
 * student's join date) on which they met the challenge rule.
 */
export async function computeChallengeProgress(
  db: SupabaseClient,
  userId: string,
  challenge: ChallengeRow,
  joinedAt: string | null,
  tzOffset: number,
): Promise<ChallengeProgress> {
  const today = todayKey(tzOffset);
  const joinKey = joinedAt ? localDateKey(joinedAt, tzOffset) : challenge.start_date;
  const startKey = joinKey > challenge.start_date ? joinKey : challenge.start_date;
  const endKey = challenge.end_date < today ? challenge.end_date : today;

  const windowDays = Math.max(0, daysBetweenKeys(startKey, endKey) + 1);
  if (windowDays <= 0) return EMPTY;

  // A student who joins late can still complete, but the target cannot exceed
  // the remaining days of the challenge window.
  const targetDays = Math.min(challenge.duration_days, windowDays);

  const startInstant = localDayStart(startKey, tzOffset).toISOString();
  const endInstant = localDayStart(addDaysKey(endKey, 1), tzOffset).toISOString();
  const threshold = Number(challenge.threshold_value ?? 0);
  let daysMet = 0;

  if (challenge.metric === 'water' || challenge.metric === 'exercise') {
    const table = challenge.metric === 'water' ? 'water_logs' : 'exercise_logs';
    const timeColumn = challenge.metric === 'water' ? 'logged_at' : 'performed_at';
    const valueColumn = challenge.metric === 'water' ? 'amount_ml' : 'duration_minutes';

    const { data } = await db
      .from(table)
      .select(`${valueColumn}, ${timeColumn}`)
      .eq('user_id', userId)
      .gte(timeColumn, startInstant)
      .lt(timeColumn, endInstant);

    const perDay = new Map<string, number>();
    for (const raw of data ?? []) {
      const row = raw as Record<string, unknown>;
      const key = localDateKey(String(row[timeColumn]), tzOffset);
      perDay.set(key, (perDay.get(key) ?? 0) + Number(row[valueColumn]));
    }
    daysMet = [...perDay.values()].filter((value) => value >= threshold && value > 0).length;
  } else if (challenge.metric === 'habit') {
    const { data } = await db
      .from('goal_checkins')
      .select('completed_on')
      .eq('user_id', userId)
      .gte('completed_on', startKey)
      .lte('completed_on', endKey);
    daysMet = new Set((data ?? []).map((row) => row.completed_on as string)).size;
  } else {
    const days = new Set<string>();
    const [water, exercise, nutrition] = await Promise.all([
      db.from('water_logs').select('logged_at').eq('user_id', userId)
        .gte('logged_at', startInstant).lt('logged_at', endInstant),
      db.from('exercise_logs').select('performed_at').eq('user_id', userId)
        .gte('performed_at', startInstant).lt('performed_at', endInstant),
      db.from('nutrition_logs').select('logged_at').eq('user_id', userId)
        .gte('logged_at', startInstant).lt('logged_at', endInstant),
    ]);
    for (const row of water.data ?? []) days.add(localDateKey(row.logged_at as string, tzOffset));
    for (const row of exercise.data ?? []) days.add(localDateKey(row.performed_at as string, tzOffset));
    for (const row of nutrition.data ?? []) days.add(localDateKey(row.logged_at as string, tzOffset));
    daysMet = days.size;
  }

  return {
    progress: Number.isFinite(daysMet) ? daysMet : 0,
    targetDays,
    windowDays,
    completed: daysMet >= targetDays,
  };
}

export function challengeStatusLabel(
  status: ChallengeRow['status'],
  startDate: string,
  endDate: string,
  today: string,
): 'Upcoming' | 'Active' | 'Ended' | 'Draft' | 'Inactive' {
  if (status === 'draft') return 'Draft';
  if (status === 'inactive') return 'Inactive';
  if (today < startDate) return 'Upcoming';
  if (today > endDate) return 'Ended';
  return 'Active';
}

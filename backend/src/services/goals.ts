import type { SupabaseClient } from '@supabase/supabase-js';
import {
  addDaysKey,
  listDateKeys,
  localDateKey,
  startOfWeekKey,
  todayKey,
} from '../utils/day.js';

export type GoalMetric = 'water' | 'exercise' | 'weight' | 'habit';
export type GoalFrequency = 'daily' | 'weekly' | 'once';

export interface GoalRow {
  id: string;
  user_id: string;
  title: string;
  metric: GoalMetric;
  target_value: number | string;
  frequency: GoalFrequency;
  deadline: string | null;
  status: 'active' | 'completed' | 'archived';
  created_at: string;
}

export interface DecoratedGoal extends Omit<GoalRow, 'target_value'> {
  target_value: number;
  progress: number;
  currentValue: number;
  targetValue: number;
  unit: string;
  streak: number;
  metToday: boolean;
  periodLabel: string;
  daysCompleted: number;
  daysTarget: number;
}

const UNIT: Record<GoalMetric, string> = {
  water: 'ml',
  exercise: 'min',
  weight: 'kg',
  habit: 'check-ins',
};

const LOOKBACK_DAYS = 60;

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function countStreak(activeDays: Set<string>, today: string): number {
  let cursor = activeDays.has(today) ? today : addDaysKey(today, -1);
  let streak = 0;
  while (activeDays.has(cursor) && streak < LOOKBACK_DAYS) {
    streak += 1;
    cursor = addDaysKey(cursor, -1);
  }
  return streak;
}

/**
 * Attaches progress, streak and period information to goals using the
 * student's real recorded activity. Progress is derived from logs wherever
 * possible, not from a stored counter that could drift.
 */
export async function decorateGoals(
  db: SupabaseClient,
  userId: string,
  goals: GoalRow[],
  tzOffset: number,
): Promise<DecoratedGoal[]> {
  if (goals.length === 0) return [];

  const today = todayKey(tzOffset);
  const fromKey = addDaysKey(today, -(LOOKBACK_DAYS - 1));
  const fromInstant = new Date(`${fromKey}T00:00:00.000Z`).toISOString();

  const [water, exercise, checkins, measurements] = await Promise.all([
    db
      .from('water_logs')
      .select('amount_ml, logged_at')
      .eq('user_id', userId)
      .gte('logged_at', fromInstant),
    db
      .from('exercise_logs')
      .select('duration_minutes, performed_at')
      .eq('user_id', userId)
      .gte('performed_at', fromInstant),
    db
      .from('goal_checkins')
      .select('goal_id, completed_on')
      .eq('user_id', userId)
      .gte('completed_on', fromKey)
      .lte('completed_on', today),
    db
      .from('health_measurements')
      .select('weight_kg, measured_on')
      .eq('user_id', userId)
      .order('measured_on', { ascending: true })
      .limit(100),
  ]);

  const waterByDay = new Map<string, number>();
  for (const row of water.data ?? []) {
    const key = localDateKey(row.logged_at as string, tzOffset);
    waterByDay.set(key, (waterByDay.get(key) ?? 0) + Number(row.amount_ml));
  }

  const exerciseByDay = new Map<string, number>();
  for (const row of exercise.data ?? []) {
    const key = localDateKey(row.performed_at as string, tzOffset);
    exerciseByDay.set(key, (exerciseByDay.get(key) ?? 0) + Number(row.duration_minutes));
  }

  const checkinsByGoal = new Map<string, Set<string>>();
  for (const row of checkins.data ?? []) {
    const set = checkinsByGoal.get(row.goal_id as string) ?? new Set<string>();
    set.add(row.completed_on as string);
    checkinsByGoal.set(row.goal_id as string, set);
  }

  const measurementRows = (measurements.data ?? []) as { weight_kg: number; measured_on: string }[];

  return goals.map((goal) => {
    const target = Number(goal.target_value);
    const unit = UNIT[goal.metric];
    const periodStart =
      goal.frequency === 'daily'
        ? today
        : goal.frequency === 'weekly'
          ? startOfWeekKey(today)
          : localDateKey(goal.created_at, tzOffset);

    const periodKeys = listDateKeys(periodStart, today);

    let current = 0;
    let daysCompleted = 0;
    let streakSource: Set<string>;

    if (goal.metric === 'water' || goal.metric === 'exercise') {
      const series = goal.metric === 'water' ? waterByDay : exerciseByDay;
      current = periodKeys.reduce((sum, key) => sum + (series.get(key) ?? 0), 0);
      daysCompleted = periodKeys.filter((key) => (series.get(key) ?? 0) > 0).length;
      streakSource = new Set(
        [...series.entries()].filter(([, value]) => value > 0).map(([key]) => key),
      );
    } else if (goal.metric === 'habit') {
      const set = checkinsByGoal.get(goal.id) ?? new Set<string>();
      current = periodKeys.filter((key) => set.has(key)).length;
      daysCompleted = current;
      streakSource = set;
    } else {
      const relevant = measurementRows.filter((m) => m.measured_on >= periodStart);
      const latest = relevant.at(-1) ?? measurementRows.at(-1);
      const first = relevant[0] ?? measurementRows[0];
      current = latest ? Number(latest.weight_kg) : 0;
      daysCompleted = new Set(relevant.map((m) => m.measured_on)).size;
      streakSource = new Set(measurementRows.map((m) => m.measured_on));
      if (first && latest && target !== Number(first.weight_kg)) {
        const progress =
          (Number(first.weight_kg) - Number(latest.weight_kg)) /
          (Number(first.weight_kg) - target);
        return {
          ...goal,
          target_value: target,
          currentValue: current,
          targetValue: target,
          unit,
          progress: clamp01(progress),
          streak: countStreak(streakSource, today),
          metToday: Math.abs(current - target) <= 0.5,
          periodLabel: goal.frequency === 'weekly' ? 'This week' : 'Overall',
          daysCompleted,
          daysTarget: 1,
        };
      }
      return {
        ...goal,
        target_value: target,
        currentValue: current,
        targetValue: target,
        unit,
        progress: latest && Math.abs(current - target) <= 0.5 ? 1 : 0,
        streak: countStreak(streakSource, today),
        metToday: latest ? Math.abs(current - target) <= 0.5 : false,
        periodLabel: 'Overall',
        daysCompleted,
        daysTarget: 1,
      };
    }

    const progress = clamp01(current / target);
    return {
      ...goal,
      target_value: target,
      currentValue: current,
      targetValue: target,
      unit,
      progress,
      streak: countStreak(streakSource, today),
      metToday: current >= target,
      periodLabel:
        goal.frequency === 'daily' ? 'Today' : goal.frequency === 'weekly' ? 'This week' : 'Since created',
      daysCompleted,
      daysTarget: goal.metric === 'habit' ? Math.round(target) : Math.max(1, periodKeys.length),
    };
  });
}

import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, send } from '../lib/errors.js';
import { requireAuth, requireStudent } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { tzOffsetSchema } from '../validators/schemas.js';
import type { AuthedRequest } from '../types.js';
import { decorateGoals, type GoalRow } from '../services/goals.js';
import { dayBounds, lastNDays, listDateKeys, localDateKey, todayKey } from '../utils/day.js';
import { bmiCategory, calculateBmi } from '../utils/bmi.js';

const router = Router();
router.use(requireAuth, requireStudent);

const dashboardQuery = z.object({ tzOffset: tzOffsetSchema });

/**
 * GET /api/dashboard
 * Everything on the student dashboard comes from this single call and is
 * derived from the student's own rows. The health score formula is documented
 * in the README and shown in the UI.
 */
router.get(
  '/',
  validate({ query: dashboardQuery }),
  asyncHandler(async (req, res) => {
    const { auth } = req as AuthedRequest;
    const { tzOffset } = req.query as unknown as z.infer<typeof dashboardQuery>;
    const userId = auth.user.id;
    const db = auth.db;

    const today = todayKey(tzOffset);
    const todayRange = dayBounds(today, tzOffset);
    const week = lastNDays(7, tzOffset);

    const [water, exercise, nutrition, checkinsWeek, checkinsToday, goals, measurements, unread, participation] =
      await Promise.all([
        db.from('water_logs').select('amount_ml, logged_at').eq('user_id', userId)
          .gte('logged_at', week.start.toISOString()).lt('logged_at', week.end.toISOString()),
        db.from('exercise_logs').select('exercise_type, duration_minutes, performed_at').eq('user_id', userId)
          .gte('performed_at', week.start.toISOString()).lt('performed_at', week.end.toISOString()),
        db.from('nutrition_logs').select('meal_type, description, calories_estimate, logged_at').eq('user_id', userId)
          .gte('logged_at', todayRange.start.toISOString()).lt('logged_at', todayRange.end.toISOString()),
        db.from('goal_checkins').select('goal_id, completed_on').eq('user_id', userId)
          .gte('completed_on', week.startKey).lte('completed_on', today),
        db.from('goal_checkins').select('goal_id').eq('user_id', userId).eq('completed_on', today),
        db.from('goals').select('*').eq('user_id', userId).eq('status', 'active')
          .order('created_at', { ascending: false }),
        db.from('health_measurements').select('*').eq('user_id', userId)
          .order('measured_on', { ascending: false }).limit(12),
        db.from('notifications').select('id', { count: 'exact', head: true })
          .eq('user_id', userId).is('read_at', null),
        db.from('challenge_participants').select('id').eq('user_id', userId).eq('status', 'active'),
      ]);

    const waterRows = water.data ?? [];
    const exerciseRows = exercise.data ?? [];
    const mealRows = nutrition.data ?? [];
    const checkinRows = checkinsWeek.data ?? [];
    const measurementRows = measurements.data ?? [];

    const waterByDay = new Map<string, number>();
    for (const row of waterRows) {
      const key = localDateKey(row.logged_at as string, tzOffset);
      waterByDay.set(key, (waterByDay.get(key) ?? 0) + Number(row.amount_ml));
    }
    const exerciseByDay = new Map<string, number>();
    for (const row of exerciseRows) {
      const key = localDateKey(row.performed_at as string, tzOffset);
      exerciseByDay.set(key, (exerciseByDay.get(key) ?? 0) + Number(row.duration_minutes));
    }
    const checkinsByDay = new Map<string, number>();
    for (const row of checkinRows) {
      const key = row.completed_on as string;
      checkinsByDay.set(key, (checkinsByDay.get(key) ?? 0) + 1);
    }

    const decorated = await decorateGoals(db, userId, (goals.data ?? []) as GoalRow[], tzOffset);
    const waterGoal = decorated.find((goal) => goal.metric === 'water')?.targetValue ?? 2000;
    const exerciseGoal = decorated.find((goal) => goal.metric === 'exercise')?.targetValue ?? 30;
    const habitGoals = decorated.filter((goal) => goal.metric === 'habit');
    const waterToday = waterByDay.get(today) ?? 0;
    const exerciseToday = exerciseByDay.get(today) ?? 0;
    const checkinsTodayCount = (checkinsToday.data ?? []).length;

    // Documented daily wellness score (0-100):
    //   hydration 35 · movement 35 · habits 15 · logging 15
    const waterScore = Math.min(waterToday / waterGoal, 1) * 35;
    const exerciseScore = Math.min(exerciseToday / exerciseGoal, 1) * 35;
    const habitScore =
      habitGoals.length > 0
        ? Math.min(checkinsTodayCount / habitGoals.length, 1) * 15
        : checkinsTodayCount > 0
          ? 15
          : 0;
    const loggingScore = waterToday > 0 || exerciseToday > 0 || mealRows.length > 0 ? 15 : 0;
    const score = Math.round(waterScore + exerciseScore + habitScore + loggingScore);

    const weekly = listDateKeys(week.startKey, week.endKey).map((date) => ({
      date,
      waterMl: Math.round(waterByDay.get(date) ?? 0),
      exerciseMinutes: Math.round(exerciseByDay.get(date) ?? 0),
      checkins: checkinsByDay.get(date) ?? 0,
    }));

    const latest = measurementRows[0] ?? null;
    const heightCm = Number(latest?.height_cm ?? auth.profile.height_cm ?? 0) || null;
    const weightKg = latest ? Number(latest.weight_kg) : null;
    const bmiValue = heightCm && weightKg ? calculateBmi(weightKg, heightCm) : null;

    type Recent = { type: string; label: string; detail: string; at: string };
    const recent: Recent[] = [
      ...waterRows.map((row) => ({
        type: 'water',
        label: 'Water',
        detail: `${Number(row.amount_ml)} ml`,
        at: row.logged_at as string,
      })),
      ...exerciseRows.map((row) => ({
        type: 'exercise',
        label: row.exercise_type as string,
        detail: `${Number(row.duration_minutes)} min`,
        at: row.performed_at as string,
      })),
      ...mealRows.map((row) => ({
        type: 'nutrition',
        label: `Meal · ${row.meal_type}`,
        detail: row.description as string,
        at: row.logged_at as string,
      })),
      ...measurementRows.slice(0, 5).map((row) => ({
        type: 'weight',
        label: 'Weight recorded',
        detail: `${Number(row.weight_kg)} kg`,
        at: `${row.measured_on}T12:00:00.000Z`,
      })),
    ]
      .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
      .slice(0, 8);

    send(res, {
      date: today,
      profile: auth.profile,
      today: {
        water: { totalMl: waterToday, goalMl: waterGoal, progress: Math.min(1, waterToday / waterGoal) },
        exercise: {
          minutes: exerciseToday,
          goalMinutes: exerciseGoal,
          sessions: exerciseRows.filter((row) => localDateKey(row.performed_at as string, tzOffset) === today).length,
          progress: Math.min(1, exerciseToday / exerciseGoal),
        },
        nutrition: {
          meals: mealRows.length,
          estimatedCalories: mealRows.reduce((sum, row) => sum + Number(row.calories_estimate ?? 0), 0),
        },
        habits: { completed: checkinsTodayCount, total: habitGoals.length },
        score,
      },
      bmi: bmiValue
        ? {
            value: bmiValue,
            category: bmiCategory(bmiValue),
            weight_kg: weightKg,
            height_cm: heightCm,
            measured_on: latest?.measured_on ?? null,
          }
        : null,
      weekly,
      goals: decorated,
      recent,
      unreadNotifications: unread.count ?? 0,
      activeChallenges: (participation.data ?? []).length,
      scoreBreakdown: {
        hydration: Math.round(waterScore),
        movement: Math.round(exerciseScore),
        habits: Math.round(habitScore),
        logging: loggingScore,
      },
    });
  }),
);

export default router;

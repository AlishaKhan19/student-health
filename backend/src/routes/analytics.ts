import { Router } from 'express';
import { z } from 'zod';
import { ApiError, asyncHandler, send } from '../lib/errors.js';
import { requireAuth, requireStudent } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { rangeQuery } from '../validators/schemas.js';
import { bmiCategory, calculateBmi } from '../utils/bmi.js';
import { listDateKeys, localDateKey, lastNDays } from '../utils/day.js';
import type { AuthedRequest } from '../types.js';

const router = Router();
router.use(requireAuth, requireStudent);

router.get(
  '/',
  validate({ query: rangeQuery }),
  asyncHandler(async (req, res) => {
    const { auth } = req as AuthedRequest;
    const { days, tzOffset } = req.query as unknown as z.infer<typeof rangeQuery>;
    const range = lastNDays(days, tzOffset);
    const startIso = range.start.toISOString();
    const endIso = range.end.toISOString();

    const [water, exercise, nutrition, checkins, measurements, goals] = await Promise.all([
      auth.db.from('water_logs').select('amount_ml, logged_at').eq('user_id', auth.user.id)
        .gte('logged_at', startIso).lt('logged_at', endIso),
      auth.db.from('exercise_logs').select('duration_minutes, performed_at').eq('user_id', auth.user.id)
        .gte('performed_at', startIso).lt('performed_at', endIso),
      auth.db.from('nutrition_logs').select('meal_type, calories_estimate, logged_at').eq('user_id', auth.user.id)
        .gte('logged_at', startIso).lt('logged_at', endIso),
      auth.db.from('goal_checkins').select('completed_on').eq('user_id', auth.user.id)
        .gte('completed_on', range.startKey).lte('completed_on', range.endKey),
      auth.db.from('health_measurements').select('height_cm, weight_kg, bmi, measured_on').eq('user_id', auth.user.id)
        .gte('measured_on', range.startKey).lte('measured_on', range.endKey)
        .order('measured_on', { ascending: true }),
      auth.db.from('goals').select('metric, status, target_value').eq('user_id', auth.user.id),
    ]);

    for (const result of [water, exercise, nutrition, checkins, measurements, goals]) {
      if (result.error) throw new ApiError(400, result.error.message);
    }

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

    const habitsByDay = new Map<string, number>();
    for (const row of checkins.data ?? []) {
      const key = row.completed_on as string;
      habitsByDay.set(key, (habitsByDay.get(key) ?? 0) + 1);
    }

    const measurementByDay = new Map<string, { weight: number; bmi: number }>();
    for (const row of measurements.data ?? []) {
      measurementByDay.set(row.measured_on as string, {
        weight: Number(row.weight_kg),
        bmi: Number(row.bmi),
      });
    }

    const goalRows = goals.data ?? [];
    const waterGoal = Number(goalRows.find((goal) => goal.metric === 'water')?.target_value ?? 2000);
    const exerciseGoal = Number(goalRows.find((goal) => goal.metric === 'exercise')?.target_value ?? 30);
    const habitGoals = goalRows.filter((goal) => goal.metric === 'habit').length;

    const series = listDateKeys(range.startKey, range.endKey).map((date) => ({
      date,
      waterMl: Math.round(waterByDay.get(date) ?? 0),
      exerciseMinutes: Math.round(exerciseByDay.get(date) ?? 0),
      habits: habitsByDay.get(date) ?? 0,
      weightKg: measurementByDay.get(date)?.weight ?? null,
      bmi: measurementByDay.get(date)?.bmi ?? null,
    }));

    const waterTotal = series.reduce((sum, day) => sum + day.waterMl, 0);
    const exerciseTotal = series.reduce((sum, day) => sum + day.exerciseMinutes, 0);
    const trackingDays = new Set<string>();
    for (const row of water.data ?? []) trackingDays.add(localDateKey(row.logged_at as string, tzOffset));
    for (const row of exercise.data ?? []) trackingDays.add(localDateKey(row.performed_at as string, tzOffset));
    for (const row of nutrition.data ?? []) trackingDays.add(localDateKey(row.logged_at as string, tzOffset));
    for (const row of checkins.data ?? []) trackingDays.add(row.completed_on as string);

    const measuredDays = (measurements.data ?? []).map((row) => row.measured_on as string);
    const firstMeasure = measurements.data?.[0];
    const lastMeasure = measurements.data?.[measurements.data.length - 1];
    const weightChange =
      firstMeasure && lastMeasure ? Math.round((Number(lastMeasure.weight_kg) - Number(firstMeasure.weight_kg)) * 10) / 10 : null;

    const latestBmi = lastMeasure ? Number(lastMeasure.bmi) : null;
    const habitCheckins = (checkins.data ?? []).length;
    const habitCompletionRate =
      habitGoals > 0 ? Math.min(100, Math.round((habitCheckins / (habitGoals * days)) * 100)) : null;
    const completedGoals = goalRows.filter((goal) => goal.status === 'completed').length;
    const totalGoals = goalRows.length;
    const goalAchievementRate = totalGoals > 0 ? Math.round((completedGoals / totalGoals) * 100) : null;

    const exerciseDays = series.filter((day) => day.exerciseMinutes > 0).length;
    const waterDaysMet = series.filter((day) => day.waterMl >= waterGoal).length;
    const mealsLogged = (nutrition.data ?? []).length;

    const insights: string[] = [];
    if (trackingDays.size === 0) {
      insights.push(`No health data has been recorded in the last ${days} days yet.`);
    } else {
      insights.push(`You recorded health data on ${trackingDays.size} of the last ${days} days.`);
      if (exerciseDays > 0) {
        insights.push(`You exercised on ${exerciseDays} ${exerciseDays === 1 ? 'day' : 'days'} — ${exerciseTotal} minutes in total.`);
      }
      if (waterTotal > 0) {
        insights.push(
          `You averaged ${Math.round(waterTotal / days)} ml of water per day and met your ${waterGoal} ml target on ${waterDaysMet} ${waterDaysMet === 1 ? 'day' : 'days'}.`,
        );
      }
      if (goalAchievementRate !== null) {
        insights.push(`${completedGoals} of ${totalGoals} goals are marked complete (${goalAchievementRate}%).`);
      }
      if (weightChange !== null && measuredDays.length >= 2) {
        const direction = weightChange > 0 ? 'up' : weightChange < 0 ? 'down' : 'unchanged';
        insights.push(
          direction === 'unchanged'
            ? 'Your recorded weight is unchanged across these measurements.'
            : `Your recorded weight is ${direction} ${Math.abs(weightChange)} kg across these measurements.`,
        );
      }
    }

    send(res, {
      range: { from: range.startKey, to: range.endKey, days },
      series,
      summaries: {
        waterTotalMl: waterTotal,
        waterDailyAvgMl: Math.round(waterTotal / days),
        waterDaysMet,
        waterGoalMl: waterGoal,
        exerciseTotalMinutes: exerciseTotal,
        exerciseActiveDays: exerciseDays,
        exerciseAvgMinutes: Math.round(exerciseTotal / days),
        exerciseGoalMinutes: exerciseGoal,
        mealsLogged,
        habitCheckins,
        habitCompletionRate,
        completedGoals,
        totalGoals,
        goalAchievementRate,
        trackingDays: trackingDays.size,
        weightChangeKg: weightChange,
        latestWeightKg: lastMeasure ? Number(lastMeasure.weight_kg) : null,
        latestBmi,
        latestBmiCategory: latestBmi !== null ? bmiCategory(latestBmi) : null,
      },
      insights,
      empty: trackingDays.size === 0 && measuredDays.length === 0,
    });
  }),
);

export default router;

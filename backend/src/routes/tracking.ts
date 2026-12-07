import { Router } from 'express';
import { z } from 'zod';
import { ApiError, asyncHandler, send } from '../lib/errors.js';
import { requireAuth, requireStudent } from '../middleware/auth.js';
import { idParams, validate } from '../middleware/validate.js';
import {
  exerciseSchema,
  isoDate,
  nutritionSchema,
  tzOffsetSchema,
  waterSchema,
} from '../validators/schemas.js';
import { evaluateAchievements } from '../services/achievements.js';
import { addDaysKey, localDayStart, todayKey } from '../utils/day.js';
import type { AuthedRequest } from '../types.js';
import type { SupabaseClient } from '@supabase/supabase-js';

const router = Router();
router.use(requireAuth, requireStudent);

const listQuery = z.object({
  from: isoDate.optional(),
  to: isoDate.optional(),
  tzOffset: tzOffsetSchema,
  limit: z.coerce.number().int().min(1).max(200).default(100),
});

async function listLogs(
  db: SupabaseClient,
  table: 'water_logs' | 'exercise_logs' | 'nutrition_logs',
  timeColumn: string,
  userId: string,
  query: z.infer<typeof listQuery>,
) {
  const { tzOffset, limit } = query;
  const to = query.to ?? todayKey(tzOffset);
  const from = query.from ?? addDaysKey(to, -29);
  const start = localDayStart(from, tzOffset).toISOString();
  const end = localDayStart(addDaysKey(to, 1), tzOffset).toISOString();

  const { data, error } = await db
    .from(table)
    .select('*')
    .eq('user_id', userId)
    .gte(timeColumn, start)
    .lt(timeColumn, end)
    .order(timeColumn, { ascending: false })
    .limit(limit);

  if (error) throw new ApiError(400, error.message);
  return { items: data ?? [], from, to };
}

// ---------------------------------------------------------------- water
router.get(
  '/water',
  validate({ query: listQuery }),
  asyncHandler(async (req, res) => {
    const { auth } = req as AuthedRequest;
    const result = await listLogs(
      auth.db,
      'water_logs',
      'logged_at',
      auth.user.id,
      req.query as unknown as z.infer<typeof listQuery>,
    );
    const totalMl = result.items.reduce((sum, row) => sum + Number(row.amount_ml), 0);
    send(res, { ...result, totalMl });
  }),
);

router.post(
  '/water',
  validate({ body: waterSchema }),
  asyncHandler(async (req, res) => {
    const { auth } = req as AuthedRequest;
    const body = req.body as z.infer<typeof waterSchema>;
    const { data, error } = await auth.db
      .from('water_logs')
      .insert({
        user_id: auth.user.id,
        amount_ml: body.amount_ml,
        logged_at: body.logged_at ?? new Date().toISOString(),
      })
      .select('*')
      .maybeSingle();

    if (error) throw new ApiError(400, error.message);
    const badges = await evaluateAchievements(auth.user.id);
    send(res, { log: data, newBadges: badges }, 201);
  }),
);

router.patch(
  '/water/:id',
  validate({ params: idParams, body: waterSchema.partial() }),
  asyncHandler(async (req, res) => {
    const { auth } = req as AuthedRequest;
    const { data, error } = await auth.db
      .from('water_logs')
      .update(req.body)
      .eq('id', req.params.id)
      .eq('user_id', auth.user.id)
      .select('*')
      .maybeSingle();
    if (error) throw new ApiError(400, error.message);
    if (!data) throw new ApiError(404, 'Log not found.', 'NOT_FOUND');
    send(res, { log: data });
  }),
);

router.delete(
  '/water/:id',
  validate({ params: idParams }),
  asyncHandler(async (req, res) => {
    const { auth } = req as AuthedRequest;
    const { error } = await auth.db.from('water_logs').delete().eq('id', req.params.id).eq('user_id', auth.user.id);
    if (error) throw new ApiError(400, error.message);
    send(res, { deleted: true });
  }),
);

// ---------------------------------------------------------------- exercise
router.get(
  '/exercise',
  validate({ query: listQuery }),
  asyncHandler(async (req, res) => {
    const { auth } = req as AuthedRequest;
    const result = await listLogs(
      auth.db,
      'exercise_logs',
      'performed_at',
      auth.user.id,
      req.query as unknown as z.infer<typeof listQuery>,
    );
    const totalMinutes = result.items.reduce((sum, row) => sum + Number(row.duration_minutes), 0);
    send(res, { ...result, totalMinutes });
  }),
);

router.post(
  '/exercise',
  validate({ body: exerciseSchema }),
  asyncHandler(async (req, res) => {
    const { auth } = req as AuthedRequest;
    const body = req.body as z.infer<typeof exerciseSchema>;
    const { data, error } = await auth.db
      .from('exercise_logs')
      .insert({
        user_id: auth.user.id,
        exercise_type: body.exercise_type,
        duration_minutes: body.duration_minutes,
        performed_at: body.performed_at ?? new Date().toISOString(),
        notes: body.notes ?? null,
      })
      .select('*')
      .maybeSingle();

    if (error) throw new ApiError(400, error.message);
    const badges = await evaluateAchievements(auth.user.id);
    send(res, { log: data, newBadges: badges }, 201);
  }),
);

router.patch(
  '/exercise/:id',
  validate({ params: idParams, body: exerciseSchema.partial() }),
  asyncHandler(async (req, res) => {
    const { auth } = req as AuthedRequest;
    const { data, error } = await auth.db
      .from('exercise_logs')
      .update(req.body)
      .eq('id', req.params.id)
      .eq('user_id', auth.user.id)
      .select('*')
      .maybeSingle();
    if (error) throw new ApiError(400, error.message);
    if (!data) throw new ApiError(404, 'Log not found.', 'NOT_FOUND');
    send(res, { log: data });
  }),
);

router.delete(
  '/exercise/:id',
  validate({ params: idParams }),
  asyncHandler(async (req, res) => {
    const { auth } = req as AuthedRequest;
    const { error } = await auth.db
      .from('exercise_logs')
      .delete()
      .eq('id', req.params.id)
      .eq('user_id', auth.user.id);
    if (error) throw new ApiError(400, error.message);
    send(res, { deleted: true });
  }),
);

// ---------------------------------------------------------------- nutrition
router.get(
  '/nutrition',
  validate({ query: listQuery }),
  asyncHandler(async (req, res) => {
    const { auth } = req as AuthedRequest;
    const result = await listLogs(
      auth.db,
      'nutrition_logs',
      'logged_at',
      auth.user.id,
      req.query as unknown as z.infer<typeof listQuery>,
    );
    send(res, result);
  }),
);

router.post(
  '/nutrition',
  validate({ body: nutritionSchema }),
  asyncHandler(async (req, res) => {
    const { auth } = req as AuthedRequest;
    const body = req.body as z.infer<typeof nutritionSchema>;
    const { data, error } = await auth.db
      .from('nutrition_logs')
      .insert({
        user_id: auth.user.id,
        meal_type: body.meal_type,
        description: body.description,
        calories_estimate: body.calories_estimate ?? null,
        logged_at: body.logged_at ?? new Date().toISOString(),
      })
      .select('*')
      .maybeSingle();

    if (error) throw new ApiError(400, error.message);
    const badges = await evaluateAchievements(auth.user.id);
    send(res, { log: data, newBadges: badges }, 201);
  }),
);

router.patch(
  '/nutrition/:id',
  validate({ params: idParams, body: nutritionSchema.partial() }),
  asyncHandler(async (req, res) => {
    const { auth } = req as AuthedRequest;
    const { data, error } = await auth.db
      .from('nutrition_logs')
      .update(req.body)
      .eq('id', req.params.id)
      .eq('user_id', auth.user.id)
      .select('*')
      .maybeSingle();
    if (error) throw new ApiError(400, error.message);
    if (!data) throw new ApiError(404, 'Meal not found.', 'NOT_FOUND');
    send(res, { log: data });
  }),
);

router.delete(
  '/nutrition/:id',
  validate({ params: idParams }),
  asyncHandler(async (req, res) => {
    const { auth } = req as AuthedRequest;
    const { error } = await auth.db
      .from('nutrition_logs')
      .delete()
      .eq('id', req.params.id)
      .eq('user_id', auth.user.id);
    if (error) throw new ApiError(400, error.message);
    send(res, { deleted: true });
  }),
);

export default router;

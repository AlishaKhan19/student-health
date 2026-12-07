import { Router } from 'express';
import { z } from 'zod';
import { ApiError, asyncHandler, send } from '../lib/errors.js';
import { requireAuth, requireStudent } from '../middleware/auth.js';
import { idParams, validate } from '../middleware/validate.js';
import {
  checkinSchema,
  goalCreateSchema,
  goalUpdateSchema,
  isoDate,
  tzOffsetSchema,
} from '../validators/schemas.js';
import { decorateGoals, type GoalRow } from '../services/goals.js';
import { evaluateAchievements } from '../services/achievements.js';
import { addDaysKey, todayKey } from '../utils/day.js';
import type { AuthedRequest } from '../types.js';

const router = Router();
router.use(requireAuth, requireStudent);

const listQuery = z.object({ tzOffset: tzOffsetSchema });

router.get(
  '/',
  validate({ query: listQuery }),
  asyncHandler(async (req, res) => {
    const { auth } = req as AuthedRequest;
    const { tzOffset } = req.query as unknown as z.infer<typeof listQuery>;
    const today = todayKey(tzOffset);

    const [{ data: goals, error }, { data: checkins }] = await Promise.all([
      auth.db.from('goals').select('*').eq('user_id', auth.user.id).order('created_at', { ascending: false }),
      auth.db
        .from('goal_checkins')
        .select('goal_id, completed_on')
        .eq('user_id', auth.user.id)
        .gte('completed_on', addDaysKey(today, -29))
        .lte('completed_on', today),
    ]);

    if (error) throw new ApiError(400, error.message);

    const decorated = await decorateGoals(auth.db, auth.user.id, (goals ?? []) as GoalRow[], tzOffset);
    send(res, { goals: decorated, checkins: checkins ?? [], today });
  }),
);

router.post(
  '/',
  validate({ body: goalCreateSchema, query: listQuery }),
  asyncHandler(async (req, res) => {
    const { auth } = req as AuthedRequest;
    const { tzOffset } = req.query as unknown as z.infer<typeof listQuery>;
    const body = req.body as z.infer<typeof goalCreateSchema>;

    const { data, error } = await auth.db
      .from('goals')
      .insert({
        user_id: auth.user.id,
        title: body.title,
        metric: body.metric,
        target_value: body.target_value,
        frequency: body.frequency,
        deadline: body.deadline ?? null,
      })
      .select('*')
      .maybeSingle();

    if (error) throw new ApiError(400, error.message);

    const [decorated] = await decorateGoals(auth.db, auth.user.id, [data as GoalRow], tzOffset);
    send(res, { goal: decorated }, 201);
  }),
);

router.patch(
  '/:id',
  validate({ params: idParams, body: goalUpdateSchema, query: listQuery }),
  asyncHandler(async (req, res) => {
    const { auth } = req as AuthedRequest;
    const { tzOffset } = req.query as unknown as z.infer<typeof listQuery>;

    const { data: existing } = await auth.db
      .from('goals')
      .select('id, status, title')
      .eq('id', req.params.id)
      .eq('user_id', auth.user.id)
      .maybeSingle();

    if (!existing) throw new ApiError(404, 'Goal not found.', 'NOT_FOUND');

    const { data, error } = await auth.db
      .from('goals')
      .update(req.body)
      .eq('id', req.params.id)
      .eq('user_id', auth.user.id)
      .select('*')
      .maybeSingle();

    if (error) throw new ApiError(400, error.message);

    if (req.body.status === 'completed' && existing.status !== 'completed') {
      await auth.db.from('notifications').insert({
        user_id: auth.user.id,
        type: 'system',
        title: `Goal completed: ${existing.title}`,
        body: 'You marked this goal as complete. Take a moment to recognise the work you put in.',
        link: '/app/goals',
      });
      await evaluateAchievements(auth.user.id);
    }

    const [decorated] = await decorateGoals(auth.db, auth.user.id, [data as GoalRow], tzOffset);
    send(res, { goal: decorated });
  }),
);

router.delete(
  '/:id',
  validate({ params: idParams }),
  asyncHandler(async (req, res) => {
    const { auth } = req as AuthedRequest;
    const { error } = await auth.db.from('goals').delete().eq('id', req.params.id).eq('user_id', auth.user.id);
    if (error) throw new ApiError(400, error.message);
    send(res, { deleted: true });
  }),
);

router.post(
  '/:id/checkin',
  validate({ params: idParams, body: checkinSchema, query: listQuery }),
  asyncHandler(async (req, res) => {
    const { auth } = req as AuthedRequest;
    const { tzOffset } = req.query as unknown as z.infer<typeof listQuery>;
    const body = req.body as z.infer<typeof checkinSchema>;
    const date = body.date ?? todayKey(tzOffset);

    const { data: goal } = await auth.db
      .from('goals')
      .select('id, title, status')
      .eq('id', req.params.id)
      .eq('user_id', auth.user.id)
      .maybeSingle();

    if (!goal) throw new ApiError(404, 'Goal not found.', 'NOT_FOUND');
    if (goal.status !== 'active') throw new ApiError(409, 'Only active goals can be checked in.', 'CONFLICT');

    const { error } = await auth.db.from('goal_checkins').upsert(
      { goal_id: goal.id, user_id: auth.user.id, completed_on: date },
      { onConflict: 'goal_id,completed_on', ignoreDuplicates: true },
    );

    if (error) throw new ApiError(400, error.message);
    const badges = await evaluateAchievements(auth.user.id);

    const { data: checkins } = await auth.db
      .from('goal_checkins')
      .select('goal_id, completed_on')
      .eq('goal_id', goal.id)
      .order('completed_on', { ascending: false })
      .limit(60);

    send(res, { checkins: checkins ?? [], newBadges: badges }, 201);
  }),
);

router.delete(
  '/:id/checkin',
  validate({ params: idParams, query: z.object({ date: isoDate }) }),
  asyncHandler(async (req, res) => {
    const { auth } = req as AuthedRequest;
    const { error } = await auth.db
      .from('goal_checkins')
      .delete()
      .eq('goal_id', req.params.id)
      .eq('user_id', auth.user.id)
      .eq('completed_on', (req.query as { date: string }).date);

    if (error) throw new ApiError(400, error.message);
    send(res, { deleted: true });
  }),
);

export default router;

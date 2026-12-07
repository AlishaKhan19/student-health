import { Router } from 'express';
import { z } from 'zod';
import { ApiError, asyncHandler, send } from '../lib/errors.js';
import { requireAuth } from '../middleware/auth.js';
import { idParams, validate } from '../middleware/validate.js';
import { notificationsQuery, preferencesSchema } from '../validators/schemas.js';
import { ensureDailyReminders } from '../services/notifications.js';
import type { AuthedRequest } from '../types.js';

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  validate({ query: notificationsQuery }),
  asyncHandler(async (req, res) => {
    const { auth } = req as AuthedRequest;
    const { tzOffset, limit } = req.query as unknown as z.infer<typeof notificationsQuery>;

    // Creates today's in-app reminders if the student enabled them. These are
    // stored notifications, not push messages — the UI says so explicitly.
    await ensureDailyReminders(auth.db, auth.user.id, tzOffset).catch(() => undefined);

    const [{ data, error }, { count }] = await Promise.all([
      auth.db
        .from('notifications')
        .select('*')
        .eq('user_id', auth.user.id)
        .order('created_at', { ascending: false })
        .limit(limit),
      auth.db.from('notifications').select('id', { count: 'exact', head: true })
        .eq('user_id', auth.user.id).is('read_at', null),
    ]);

    if (error) throw new ApiError(400, error.message);
    send(res, { notifications: data ?? [], unread: count ?? 0 });
  }),
);

router.patch(
  '/:id/read',
  validate({ params: idParams }),
  asyncHandler(async (req, res) => {
    const { auth } = req as AuthedRequest;
    const { data, error } = await auth.db
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .eq('user_id', auth.user.id)
      .select('*')
      .maybeSingle();

    if (error) throw new ApiError(400, error.message);
    if (!data) throw new ApiError(404, 'Notification not found.', 'NOT_FOUND');
    send(res, { notification: data });
  }),
);

router.post(
  '/read-all',
  asyncHandler(async (req, res) => {
    const { auth } = req as AuthedRequest;
    const { error } = await auth.db
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('user_id', auth.user.id)
      .is('read_at', null);

    if (error) throw new ApiError(400, error.message);
    send(res, { updated: true });
  }),
);

router.get(
  '/preferences',
  asyncHandler(async (req, res) => {
    const { auth } = req as AuthedRequest;
    const { data, error } = await auth.db
      .from('notification_preferences')
      .select('*')
      .eq('user_id', auth.user.id)
      .maybeSingle();

    if (error) throw new ApiError(400, error.message);
    if (data) {
      send(res, { preferences: data });
      return;
    }

    const { data: created } = await auth.db
      .from('notification_preferences')
      .insert({ user_id: auth.user.id })
      .select('*')
      .maybeSingle();
    send(res, { preferences: created });
  }),
);

router.patch(
  '/preferences',
  validate({ body: preferencesSchema }),
  asyncHandler(async (req, res) => {
    const { auth } = req as AuthedRequest;
    const { data, error } = await auth.db
      .from('notification_preferences')
      .upsert({ user_id: auth.user.id, ...req.body }, { onConflict: 'user_id' })
      .select('*')
      .maybeSingle();

    if (error) throw new ApiError(400, error.message);
    send(res, { preferences: data });
  }),
);

export default router;

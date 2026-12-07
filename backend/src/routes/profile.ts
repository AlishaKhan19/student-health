import { Router } from 'express';
import { z } from 'zod';
import { ApiError, asyncHandler, send } from '../lib/errors.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { profileUpdateSchema } from '../validators/schemas.js';
import type { AuthedRequest } from '../types.js';
import { bmiCategory, calculateBmi } from '../utils/bmi.js';

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { auth } = req as AuthedRequest;
    const [{ data: measurements }, { data: preferences }] = await Promise.all([
      auth.db
        .from('health_measurements')
        .select('*')
        .eq('user_id', auth.user.id)
        .order('measured_on', { ascending: false })
        .limit(24),
      auth.db.from('notification_preferences').select('*').eq('user_id', auth.user.id).maybeSingle(),
    ]);

    const latest = measurements?.[0] ?? null;
    const height = Number(latest?.height_cm ?? auth.profile.height_cm ?? 0) || null;
    const weight = latest ? Number(latest.weight_kg) : null;
    const bmi = height && weight ? calculateBmi(weight, height) : null;

    send(res, {
      profile: auth.profile,
      measurements: measurements ?? [],
      preferences: preferences ?? null,
      bmi: bmi
        ? { value: bmi, category: bmiCategory(bmi), height_cm: height, weight_kg: weight, measured_on: latest?.measured_on ?? null }
        : null,
    });
  }),
);

router.patch(
  '/',
  validate({ body: profileUpdateSchema }),
  asyncHandler(async (req, res) => {
    const { auth } = req as AuthedRequest;
    const { data, error } = await auth.db
      .from('profiles')
      .update(req.body)
      .eq('id', auth.user.id)
      .select('*')
      .maybeSingle();

    if (error) throw new ApiError(400, error.message);
    if (!data) throw new ApiError(404, 'Profile not found.', 'NOT_FOUND');
    send(res, { profile: data });
  }),
);

/** Saves a profile image URL that the browser uploaded to Supabase Storage. */
router.post(
  '/avatar',
  validate({ body: z.object({ path: z.string().min(3).max(500) }) }),
  asyncHandler(async (req, res) => {
    const { auth } = req as AuthedRequest;
    const { data: publicUrl } = auth.db.storage.from('avatars').getPublicUrl(req.body.path);

    const { data, error } = await auth.db
      .from('profiles')
      .update({ avatar_url: publicUrl.publicUrl })
      .eq('id', auth.user.id)
      .select('*')
      .maybeSingle();

    if (error) throw new ApiError(400, error.message);
    send(res, { profile: data, avatar_url: publicUrl.publicUrl });
  }),
);

/**
 * Irreversible self-service account deletion of health data is intentionally
 * not automatic. Students can delete individual records from each module, and
 * the Settings screen explains how to request full removal from support.
 */

export default router;

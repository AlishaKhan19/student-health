import { Router } from 'express';
import { z } from 'zod';
import { ApiError, asyncHandler, send } from '../lib/errors.js';
import { requireAuth, requireStudent } from '../middleware/auth.js';
import { idParams, validate } from '../middleware/validate.js';
import { measurementSchema, tzOffsetSchema } from '../validators/schemas.js';
import { evaluateAchievements } from '../services/achievements.js';
import { bmiCategory, calculateBmi } from '../utils/bmi.js';
import type { AuthedRequest } from '../types.js';

const router = Router();
router.use(requireAuth, requireStudent);

const listQuery = z.object({ tzOffset: tzOffsetSchema });

router.get(
  '/measurements',
  validate({ query: listQuery }),
  asyncHandler(async (req, res) => {
    const { auth } = req as AuthedRequest;
    const { data, error } = await auth.db
      .from('health_measurements')
      .select('*')
      .eq('user_id', auth.user.id)
      .order('measured_on', { ascending: false })
      .limit(120);

    if (error) throw new ApiError(400, error.message);

    const measurements = data ?? [];
    const latest = measurements[0] ?? null;
    const height = Number(latest?.height_cm ?? auth.profile.height_cm ?? 0) || null;
    const weight = latest ? Number(latest.weight_kg) : null;
    const bmi = height && weight ? calculateBmi(weight, height) : null;

    send(res, {
      measurements,
      bmi: bmi
        ? {
            value: bmi,
            category: bmiCategory(bmi),
            height_cm: height,
            weight_kg: weight,
            measured_on: latest.measured_on,
          }
        : null,
    });
  }),
);

router.post(
  '/measurements',
  validate({ body: measurementSchema }),
  asyncHandler(async (req, res) => {
    const { auth } = req as AuthedRequest;
    const body = req.body as z.infer<typeof measurementSchema>;
    const measuredOn = body.measured_on ?? new Date().toISOString().slice(0, 10);

    const { data, error } = await auth.db
      .from('health_measurements')
      .upsert(
        {
          user_id: auth.user.id,
          height_cm: body.height_cm,
          weight_kg: body.weight_kg,
          measured_on: measuredOn,
        },
        { onConflict: 'user_id,measured_on' },
      )
      .select('*')
      .maybeSingle();

    if (error) throw new ApiError(400, error.message, 'BAD_REQUEST');

    // Keep the profile height in sync so BMI works before the next measurement.
    await auth.db.from('profiles').update({ height_cm: body.height_cm }).eq('id', auth.user.id);
    const badges = await evaluateAchievements(auth.user.id);

    const bmi = calculateBmi(body.weight_kg, body.height_cm);
    send(
      res,
      {
        measurement: data,
        bmi: bmi ? { value: bmi, category: bmiCategory(bmi) } : null,
        newBadges: badges,
      },
      201,
    );
  }),
);

router.patch(
  '/measurements/:id',
  validate({ params: idParams, body: measurementSchema.partial() }),
  asyncHandler(async (req, res) => {
    const { auth } = req as AuthedRequest;
    const { data, error } = await auth.db
      .from('health_measurements')
      .update(req.body)
      .eq('id', req.params.id)
      .eq('user_id', auth.user.id)
      .select('*')
      .maybeSingle();

    if (error) throw new ApiError(400, error.message);
    if (!data) throw new ApiError(404, 'Measurement not found.', 'NOT_FOUND');
    send(res, { measurement: data });
  }),
);

router.delete(
  '/measurements/:id',
  validate({ params: idParams }),
  asyncHandler(async (req, res) => {
    const { auth } = req as AuthedRequest;
    const { error } = await auth.db
      .from('health_measurements')
      .delete()
      .eq('id', req.params.id)
      .eq('user_id', auth.user.id);

    if (error) throw new ApiError(400, error.message);
    send(res, { deleted: true });
  }),
);

export default router;

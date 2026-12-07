import { Router } from 'express';
import { z } from 'zod';
import { adminDb, anonDb } from '../config/supabase.js';
import { ApiError, asyncHandler, send } from '../lib/errors.js';
import { requireAuth } from '../middleware/auth.js';
import { loginLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { loginSchema } from '../validators/schemas.js';
import type { AuthedRequest } from '../types.js';

const router = Router();

/**
 * POST /api/auth/login
 * Accepts either an email or a student ID.
 *
 * Student-ID login happens entirely on the server: the email is resolved with
 * the service role and never returned to the browser. That avoids an unsafe
 * public "lookup email by student id" endpoint. Both failure paths return the
 * same generic message to prevent account enumeration.
 */
router.post(
  '/login',
  loginLimiter,
  validate({ body: loginSchema }),
  asyncHandler(async (req, res) => {
    const { identifier, password } = req.body as z.infer<typeof loginSchema>;
    let email = identifier.trim();

    if (!email.includes('@')) {
      const { data: profile } = await adminDb
        .from('profiles')
        .select('university_email, status')
        .ilike('student_id', email)
        .maybeSingle();

      if (!profile) throw new ApiError(401, 'Invalid credentials.', 'UNAUTHORIZED');
      if (profile.status !== 'active') {
        throw new ApiError(403, 'This account has been suspended.', 'FORBIDDEN');
      }
      email = profile.university_email as string;
    }

    const client = anonDb();
    const { data, error } = await client.auth.signInWithPassword({ email, password });

    if (error || !data.session) {
      throw new ApiError(401, 'Invalid credentials.', 'UNAUTHORIZED');
    }

    const { data: profile } = await adminDb
      .from('profiles')
      .select('*')
      .eq('id', data.session.user.id)
      .maybeSingle();

    if (!profile) throw new ApiError(403, 'No profile is linked to this account.', 'FORBIDDEN');
    if (profile.status !== 'active') {
      await client.auth.signOut();
      throw new ApiError(403, 'This account has been suspended.', 'FORBIDDEN');
    }

    send(res, {
      session: {
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
        expires_at: data.session.expires_at,
      },
      profile,
    });
  }),
);

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { auth } = req as AuthedRequest;
    send(res, { profile: auth.profile });
  }),
);

export default router;

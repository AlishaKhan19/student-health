import { Router } from 'express';
import { z } from 'zod';
import { ApiError, asyncHandler, send } from '../lib/errors.js';
import { requireAuth, requireStudent } from '../middleware/auth.js';
import { idParams, validate } from '../middleware/validate.js';
import { adminDb } from '../config/supabase.js';
import { tzOffsetSchema } from '../validators/schemas.js';
import {
  challengeStatusLabel,
  computeChallengeProgress,
  type ChallengeRow,
} from '../services/challenges.js';
import { evaluateAchievements } from '../services/achievements.js';
import { wantsNotification } from '../services/notifications.js';
import { daysBetweenKeys, todayKey } from '../utils/day.js';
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

    const [{ data: challenges, error }, { data: participation }] = await Promise.all([
      auth.db.from('challenges').select('*').eq('status', 'published').order('start_date', { ascending: true }),
      auth.db.from('challenge_participants').select('*').eq('user_id', auth.user.id),
    ]);

    if (error) throw new ApiError(400, error.message);

    const myByChallenge = new Map((participation ?? []).map((row) => [row.challenge_id as string, row]));

    const items = await Promise.all(
      ((challenges ?? []) as ChallengeRow[]).map(async (challenge) => {
        const mine = myByChallenge.get(challenge.id);
        const progress = mine
          ? await computeChallengeProgress(auth.db, auth.user.id, challenge, mine.joined_at as string, tzOffset)
          : {
              progress: 0,
              targetDays: Math.min(
                challenge.duration_days,
                Math.max(0, daysBetweenKeys(challenge.start_date, challenge.end_date) + 1),
              ),
              windowDays: Math.max(0, daysBetweenKeys(challenge.start_date, challenge.end_date) + 1),
              completed: false,
            };

        return {
          ...challenge,
          joined: Boolean(mine),
          participation: mine ?? null,
          ...progress,
          statusLabel: challengeStatusLabel(challenge.status, challenge.start_date, challenge.end_date, today),
          canJoin: !mine && today >= challenge.start_date && today <= challenge.end_date,
        };
      }),
    );

    send(res, { challenges: items, today });
  }),
);

router.get(
  '/mine',
  validate({ query: listQuery }),
  asyncHandler(async (req, res) => {
    const { auth } = req as AuthedRequest;
    const { tzOffset } = req.query as unknown as z.infer<typeof listQuery>;
    const today = todayKey(tzOffset);

    const { data, error } = await auth.db
      .from('challenge_participants')
      .select('*, challenge:challenges(*)')
      .eq('user_id', auth.user.id)
      .order('joined_at', { ascending: false });

    if (error) throw new ApiError(400, error.message);

    const items = await Promise.all(
      (data ?? []).map(async (row) => {
        const challenge = row.challenge as unknown as ChallengeRow;
        const progress = await computeChallengeProgress(
          auth.db,
          auth.user.id,
          challenge,
          row.joined_at as string,
          tzOffset,
        );
        return { ...row, ...progress };
      }),
    );

    send(res, { participations: items, today });
  }),
);

router.post(
  '/:id/join',
  validate({ params: idParams, query: listQuery }),
  asyncHandler(async (req, res) => {
    const { auth } = req as AuthedRequest;
    const { tzOffset } = req.query as unknown as z.infer<typeof listQuery>;
    const today = todayKey(tzOffset);

    // RLS already limits this select to published challenges.
    const { data: challenge } = await auth.db
      .from('challenges')
      .select('*')
      .eq('id', req.params.id)
      .eq('status', 'published')
      .maybeSingle();

    if (!challenge) throw new ApiError(404, 'Challenge not found.', 'NOT_FOUND');
    if (today < challenge.start_date) throw new ApiError(409, 'This challenge has not started yet.', 'CONFLICT');
    if (today > challenge.end_date) throw new ApiError(409, 'This challenge has ended.', 'CONFLICT');

    const { data: existing } = await auth.db
      .from('challenge_participants')
      .select('id')
      .eq('challenge_id', challenge.id)
      .eq('user_id', auth.user.id)
      .maybeSingle();

    if (existing) throw new ApiError(409, 'You have already joined this challenge.', 'CONFLICT');

    const { data, error } = await auth.db
      .from('challenge_participants')
      .insert({ challenge_id: challenge.id, user_id: auth.user.id })
      .select('*')
      .maybeSingle();

    if (error) throw new ApiError(400, error.message);

    if (await wantsNotification(auth.db, auth.user.id, 'challenge')) {
      await auth.db.from('notifications').insert({
        user_id: auth.user.id,
        type: 'challenge',
        title: `You joined: ${challenge.title}`,
        body: 'Log your activity daily to move your progress forward. Small consistent steps count.',
        link: '/app/challenges',
      });
    }

    const progress = await computeChallengeProgress(
      auth.db,
      auth.user.id,
      challenge as ChallengeRow,
      data?.joined_at as string,
      tzOffset,
    );

    const badges = await evaluateAchievements(auth.user.id);
    send(res, { participation: data, ...progress, newBadges: badges }, 201);
  }),
);

router.post(
  '/:id/progress',
  validate({ params: idParams, query: listQuery }),
  asyncHandler(async (req, res) => {
    const { auth } = req as AuthedRequest;
    const { tzOffset } = req.query as unknown as z.infer<typeof listQuery>;

    const { data: participation } = await auth.db
      .from('challenge_participants')
      .select('*, challenge:challenges(*)')
      .eq('challenge_id', req.params.id)
      .eq('user_id', auth.user.id)
      .maybeSingle();

    if (!participation) throw new ApiError(404, 'You have not joined this challenge.', 'NOT_FOUND');

    const challenge = participation.challenge as unknown as ChallengeRow;
    const progress = await computeChallengeProgress(
      auth.db,
      auth.user.id,
      challenge,
      participation.joined_at as string,
      tzOffset,
    );

    const wasCompleted = participation.status === 'completed';
    const update: Record<string, unknown> = { progress_value: progress.progress };
    if (progress.completed && !wasCompleted) {
      update.status = 'completed';
      update.completed_at = new Date().toISOString();
    }

    // Writes go through the service role: RLS deliberately forbids students from
    // editing their own participation row, so progress has to be recomputed
    // server-side from real logged activity. The row was read with the user's
    // own RLS-scoped client above, so this cannot touch another student.
    const { data, error } = await adminDb
      .from('challenge_participants')
      .update(update)
      .eq('id', participation.id)
      .eq('user_id', auth.user.id)
      .select('*')
      .maybeSingle();

    if (error) throw new ApiError(400, error.message);

    if (progress.completed && !wasCompleted) {
      if (await wantsNotification(auth.db, auth.user.id, 'challenge')) {
        await auth.db.from('notifications').insert({
          user_id: auth.user.id,
          type: 'challenge',
          title: `Challenge completed: ${challenge.title}`,
          body: 'You met the challenge target. Your badge is waiting on the Achievements screen.',
          link: '/app/achievements',
        });
      }
      await evaluateAchievements(auth.user.id);
    }

    send(res, { participation: data, ...progress });
  }),
);

router.delete(
  '/:id/leave',
  validate({ params: idParams }),
  asyncHandler(async (req, res) => {
    const { auth } = req as AuthedRequest;
    const { error } = await auth.db
      .from('challenge_participants')
      .delete()
      .eq('challenge_id', req.params.id)
      .eq('user_id', auth.user.id);
    if (error) throw new ApiError(400, error.message);
    send(res, { deleted: true });
  }),
);

export default router;

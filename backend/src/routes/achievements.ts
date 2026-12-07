import { Router } from 'express';
import { ApiError, asyncHandler, send } from '../lib/errors.js';
import { requireAuth, requireStudent } from '../middleware/auth.js';
import type { AuthedRequest } from '../types.js';

const router = Router();
router.use(requireAuth, requireStudent);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { auth } = req as AuthedRequest;
    const [{ data: catalog, error }, { data: earned }] = await Promise.all([
      auth.db.from('achievements').select('*').order('name'),
      auth.db.from('user_achievements').select('achievement_id, earned_at').eq('user_id', auth.user.id),
    ]);

    if (error) throw new ApiError(400, error.message);

    const earnedMap = new Map((earned ?? []).map((row) => [row.achievement_id as string, row.earned_at as string]));
    const achievements = (catalog ?? []).map((achievement) => ({
      ...achievement,
      earned: earnedMap.has(achievement.id as string),
      earned_at: earnedMap.get(achievement.id as string) ?? null,
    }));

    send(res, {
      achievements,
      earnedCount: achievements.filter((achievement) => achievement.earned).length,
      total: achievements.length,
    });
  }),
);

export default router;

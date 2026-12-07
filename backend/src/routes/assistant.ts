import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, send } from '../lib/errors.js';
import { requireAuth, requireStudent } from '../middleware/auth.js';
import { assistantLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { assistantMessageSchema } from '../validators/schemas.js';
import { listAssistantModels, replyToAssistant } from '../services/assistant.js';
import type { AuthedRequest } from '../types.js';

const router = Router();
router.use(requireAuth, requireStudent);

router.get(
  '/models',
  asyncHandler(async (_req, res) => {
    send(res, listAssistantModels());
  }),
);

router.post(
  '/message',
  assistantLimiter,
  validate({ body: assistantMessageSchema }),
  asyncHandler(async (req, res) => {
    const { auth } = req as AuthedRequest;
    const { message, tzOffset, model, history } = req.body as z.infer<typeof assistantMessageSchema>;

    const result = await replyToAssistant(auth.db, auth.user.id, { message, tzOffset, model, history });
    send(res, result);
  }),
);

export default router;

import { Router } from 'express';
import { z } from 'zod';
import { adminDb } from '../config/supabase.js';
import { ApiError, asyncHandler, send } from '../lib/errors.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { idParams, validate } from '../middleware/validate.js';
import {
  adminStudentsQuery,
  announcementSchema,
  challengeCreateSchema,
  challengeUpdateSchema,
  rangeQuery,
  studentStatusSchema,
} from '../validators/schemas.js';
import { notifyStudents } from '../services/notifications.js';
import { lastNDays, todayKey } from '../utils/day.js';
import type { AuthedRequest } from '../types.js';

const router = Router();
router.use(requireAuth, requireAdmin);

function safeSearch(value: string | undefined): string | null {
  if (!value) return null;
  // Strip characters that carry meaning in PostgREST filter syntax.
  const cleaned = value.replace(/[^a-zA-Z0-9@._\- ]/g, '').trim();
  return cleaned.length > 0 ? cleaned : null;
}

// ---------------------------------------------------------------- overview
router.get(
  '/overview',
  asyncHandler(async (_req, res) => {
    const { data, error } = await adminDb.rpc('admin_overview');
    if (error) throw new ApiError(400, 'Could not load dashboard statistics.');
    send(res, data);
  }),
);

// ---------------------------------------------------------------- students
router.get(
  '/students',
  validate({ query: adminStudentsQuery }),
  asyncHandler(async (req, res) => {
    const { search, status, page, pageSize } = req.query as unknown as z.infer<typeof adminStudentsQuery>;
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    let query = adminDb
      .from('profiles')
      .select('id, full_name, student_id, university_email, avatar_url, status, created_at', { count: 'exact' })
      .eq('role', 'student');

    if (status !== 'all') query = query.eq('status', status);

    const term = safeSearch(search);
    if (term) {
      query = query.or(
        `full_name.ilike.%${term}%,student_id.ilike.%${term}%,university_email.ilike.%${term}%`,
      );
    }

    const { data, count, error } = await query
      .order('created_at', { ascending: false })
      .range(from, to);

    if (error) throw new ApiError(400, 'Could not load students.');

    send(res, {
      students: data ?? [],
      pagination: {
        page,
        pageSize,
        total: count ?? 0,
        totalPages: Math.max(1, Math.ceil((count ?? 0) / pageSize)),
      },
    });
  }),
);

/** Basic account details only — no health measurements are returned. */
router.get(
  '/students/:id',
  validate({ params: idParams }),
  asyncHandler(async (req, res) => {
    const { data: student, error } = await adminDb
      .from('profiles')
      .select('id, full_name, student_id, university_email, avatar_url, status, created_at, date_of_birth')
      .eq('id', req.params.id)
      .eq('role', 'student')
      .maybeSingle();

    if (error) throw new ApiError(400, 'Could not load the student.');
    if (!student) throw new ApiError(404, 'Student not found.', 'NOT_FOUND');

    const [{ count: goalsCount }, { count: challengesCount }] = await Promise.all([
      adminDb.from('goals').select('id', { count: 'exact', head: true }).eq('user_id', student.id),
      adminDb.from('challenge_participants').select('id', { count: 'exact', head: true }).eq('user_id', student.id),
    ]);

    send(res, { student, counts: { goals: goalsCount ?? 0, challenges: challengesCount ?? 0 } });
  }),
);

router.patch(
  '/students/:id/status',
  validate({ params: idParams, body: studentStatusSchema }),
  asyncHandler(async (req, res) => {
    const { auth } = req as AuthedRequest;
    const { status } = req.body as z.infer<typeof studentStatusSchema>;

    if (req.params.id === auth.user.id) {
      throw new ApiError(400, 'You cannot change your own account status.', 'BAD_REQUEST');
    }

    const { data: student } = await adminDb
      .from('profiles')
      .select('id, role')
      .eq('id', req.params.id)
      .maybeSingle();

    if (!student) throw new ApiError(404, 'Student not found.', 'NOT_FOUND');
    if (student.role !== 'student') {
      throw new ApiError(403, 'Only student accounts can be managed here.', 'FORBIDDEN');
    }

    const { data, error } = await adminDb
      .from('profiles')
      .update({ status })
      .eq('id', req.params.id)
      .select('id, full_name, student_id, university_email, status, created_at')
      .maybeSingle();

    if (error) throw new ApiError(400, 'Could not update the account status.');
    send(res, { student: data });
  }),
);

// ---------------------------------------------------------------- challenges
router.get(
  '/challenges',
  asyncHandler(async (_req, res) => {
    const [{ data: challenges, error }, { data: participants }] = await Promise.all([
      adminDb.from('challenges').select('*').order('created_at', { ascending: false }),
      adminDb.from('challenge_participants').select('challenge_id, status'),
    ]);

    if (error) throw new ApiError(400, 'Could not load challenges.');

    const stats = new Map<string, { participants: number; completions: number }>();
    for (const row of participants ?? []) {
      const entry = stats.get(row.challenge_id as string) ?? { participants: 0, completions: 0 };
      entry.participants += 1;
      if (row.status === 'completed') entry.completions += 1;
      stats.set(row.challenge_id as string, entry);
    }

    send(res, {
      challenges: (challenges ?? []).map((challenge) => ({
        ...challenge,
        participants: stats.get(challenge.id as string)?.participants ?? 0,
        completions: stats.get(challenge.id as string)?.completions ?? 0,
      })),
    });
  }),
);

router.post(
  '/challenges',
  validate({ body: challengeCreateSchema }),
  asyncHandler(async (req, res) => {
    const { auth } = req as AuthedRequest;
    const body = req.body as z.infer<typeof challengeCreateSchema>;

    const { data, error } = await adminDb
      .from('challenges')
      .insert({
        ...body,
        threshold_value: body.threshold_value ?? null,
        created_by: auth.user.id,
      })
      .select('*')
      .maybeSingle();

    if (error) throw new ApiError(400, error.message);
    send(res, { challenge: data }, 201);
  }),
);

router.patch(
  '/challenges/:id',
  validate({ params: idParams, body: challengeUpdateSchema }),
  asyncHandler(async (req, res) => {
    const { data, error } = await adminDb
      .from('challenges')
      .update(req.body)
      .eq('id', req.params.id)
      .select('*')
      .maybeSingle();

    if (error) throw new ApiError(400, error.message);
    if (!data) throw new ApiError(404, 'Challenge not found.', 'NOT_FOUND');
    send(res, { challenge: data });
  }),
);

router.delete(
  '/challenges/:id',
  validate({ params: idParams }),
  asyncHandler(async (req, res) => {
    const { error } = await adminDb.from('challenges').delete().eq('id', req.params.id);
    if (error) throw new ApiError(400, 'Could not delete the challenge.');
    send(res, { deleted: true });
  }),
);

router.post(
  '/challenges/:id/publish',
  validate({ params: idParams }),
  asyncHandler(async (req, res) => {
    const { data: challenge, error: fetchError } = await adminDb
      .from('challenges')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle();

    if (fetchError) throw new ApiError(400, 'Could not load the challenge.');
    if (!challenge) throw new ApiError(404, 'Challenge not found.', 'NOT_FOUND');
    if (challenge.end_date < todayKey(0)) {
      throw new ApiError(400, 'This challenge has already ended. Update the dates before publishing.', 'BAD_REQUEST');
    }
    if (challenge.metric !== 'habit' && challenge.metric !== 'logging' && !challenge.threshold_value) {
      throw new ApiError(400, 'Set a daily threshold before publishing.', 'BAD_REQUEST');
    }

    const { data, error } = await adminDb
      .from('challenges')
      .update({ status: 'published' })
      .eq('id', req.params.id)
      .select('*')
      .maybeSingle();

    if (error) throw new ApiError(400, 'Could not publish the challenge.');

    await notifyStudents(adminDb, {
      title: `New challenge: ${challenge.title}`,
      body: challenge.description,
      link: '/app/challenges',
      type: 'challenge',
    });

    send(res, { challenge: data });
  }),
);

router.post(
  '/challenges/:id/deactivate',
  validate({ params: idParams }),
  asyncHandler(async (req, res) => {
    const { data, error } = await adminDb
      .from('challenges')
      .update({ status: 'inactive' })
      .eq('id', req.params.id)
      .select('*')
      .maybeSingle();

    if (error) throw new ApiError(400, 'Could not deactivate the challenge.');
    if (!data) throw new ApiError(404, 'Challenge not found.', 'NOT_FOUND');
    send(res, { challenge: data });
  }),
);

// ---------------------------------------------------------------- announcements
router.get(
  '/announcements',
  asyncHandler(async (_req, res) => {
    const { data, error } = await adminDb
      .from('announcements')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw new ApiError(400, 'Could not load announcements.');
    send(res, { announcements: data ?? [] });
  }),
);

router.post(
  '/announcements',
  validate({ body: announcementSchema }),
  asyncHandler(async (req, res) => {
    const { auth } = req as AuthedRequest;
    const { data, error } = await adminDb
      .from('announcements')
      .insert({ ...req.body, author_id: auth.user.id, status: 'draft' })
      .select('*')
      .maybeSingle();

    if (error) throw new ApiError(400, error.message);
    send(res, { announcement: data }, 201);
  }),
);

router.patch(
  '/announcements/:id',
  validate({ params: idParams, body: announcementSchema }),
  asyncHandler(async (req, res) => {
    const { data, error } = await adminDb
      .from('announcements')
      .update(req.body)
      .eq('id', req.params.id)
      .select('*')
      .maybeSingle();

    if (error) throw new ApiError(400, error.message);
    if (!data) throw new ApiError(404, 'Announcement not found.', 'NOT_FOUND');
    send(res, { announcement: data });
  }),
);

router.delete(
  '/announcements/:id',
  validate({ params: idParams }),
  asyncHandler(async (req, res) => {
    const { error } = await adminDb.from('announcements').delete().eq('id', req.params.id);
    if (error) throw new ApiError(400, 'Could not delete the announcement.');
    send(res, { deleted: true });
  }),
);

router.post(
  '/announcements/:id/publish',
  validate({ params: idParams }),
  asyncHandler(async (req, res) => {
    const { data, error } = await adminDb
      .from('announcements')
      .update({ status: 'published', published_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .select('*')
      .maybeSingle();

    if (error) throw new ApiError(400, 'Could not publish the announcement.');
    if (!data) throw new ApiError(404, 'Announcement not found.', 'NOT_FOUND');

    await notifyStudents(adminDb, {
      title: data.title,
      body: data.body,
      link: '/app/notifications',
      type: 'announcement',
    });

    send(res, { announcement: data });
  }),
);

// ---------------------------------------------------------------- reports
router.get(
  '/reports',
  validate({ query: rangeQuery }),
  asyncHandler(async (req, res) => {
    const { days, tzOffset } = req.query as unknown as z.infer<typeof rangeQuery>;
    const { startKey, endKey } = lastNDays(days, tzOffset);

    const [{ data: report, error }, { data: overview }] = await Promise.all([
      adminDb.rpc('admin_report', { p_from: startKey, p_to: endKey }),
      adminDb.rpc('admin_overview'),
    ]);

    if (error) throw new ApiError(400, 'Could not build the report.');
    send(res, { report, overview, range: { from: startKey, to: endKey, days } });
  }),
);

export default router;

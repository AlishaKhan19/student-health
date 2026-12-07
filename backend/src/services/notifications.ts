import type { SupabaseClient } from '@supabase/supabase-js';
import { addDaysKey, dayBounds, todayKey } from '../utils/day.js';

type ReminderType = 'water' | 'exercise' | 'daily_log' | 'goal_deadline';

/**
 * Creates at most one in-app reminder of each type per day, based on the
 * student's saved preferences and whether they already logged something.
 *
 * These are in-app notifications stored in the database. They are not push
 * notifications and the UI never claims they were delivered to the device.
 */
export async function ensureDailyReminders(
  db: SupabaseClient,
  userId: string,
  tzOffset: number,
): Promise<void> {
  const { data: prefs } = await db
    .from('notification_preferences')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (!prefs) return;

  const today = todayKey(tzOffset);
  const { start, end } = dayBounds(today, tzOffset);
  const startIso = start.toISOString();
  const endIso = end.toISOString();

  const [existing, water, exercise, anyLog, deadlineResult] = await Promise.all([
    db
      .from('notifications')
      .select('type')
      .eq('user_id', userId)
      .gte('created_at', startIso)
      .lt('created_at', endIso)
      .in('type', ['water', 'exercise', 'daily_log', 'goal_deadline']),
    db.from('water_logs').select('id').eq('user_id', userId)
      .gte('logged_at', startIso).lt('logged_at', endIso).limit(1),
    db.from('exercise_logs').select('id').eq('user_id', userId)
      .gte('performed_at', startIso).lt('performed_at', endIso).limit(1),
    db.from('nutrition_logs').select('id').eq('user_id', userId)
      .gte('logged_at', startIso).lt('logged_at', endIso).limit(1),
    prefs.goal_deadlines
      ? db
          .from('goals')
          .select('id, title, deadline')
          .eq('user_id', userId)
          .eq('status', 'active')
          .not('deadline', 'is', null)
          .gte('deadline', today)
          .lte('deadline', addDaysKey(today, 2))
      : Promise.resolve({ data: [] }),
  ]);

  const deadlineGoals = (deadlineResult.data ?? []) as {
    id: string;
    title: string;
    deadline: string;
  }[];

  const sent = new Set((existing.data ?? []).map((row) => row.type as ReminderType));
  const rows: {
    user_id: string;
    type: ReminderType;
    title: string;
    body: string;
    link: string;
  }[] = [];

  if (prefs.water_reminders && !sent.has('water') && (water.data ?? []).length === 0) {
    rows.push({
      user_id: userId,
      type: 'water',
      title: 'Time for a glass of water',
      body: 'You have not logged any water yet today. A small glass now keeps your hydration routine on track.',
      link: '/app/tracking?tab=water',
    });
  }

  if (prefs.exercise_reminders && !sent.has('exercise') && (exercise.data ?? []).length === 0) {
    rows.push({
      user_id: userId,
      type: 'exercise',
      title: 'A short walk counts',
      body: 'No activity logged today. Even 10 minutes of movement supports energy and focus.',
      link: '/app/tracking?tab=exercise',
    });
  }

  if (
    prefs.daily_log_reminders &&
    !sent.has('daily_log') &&
    (water.data ?? []).length === 0 &&
    (anyLog.data ?? []).length === 0
  ) {
    rows.push({
      user_id: userId,
      type: 'daily_log',
      title: 'Log today’s health data',
      body: 'A quick check-in keeps your dashboard and trends accurate.',
      link: '/app/tracking',
    });
  }

  if (prefs.goal_deadlines && !sent.has('goal_deadline')) {
    for (const goal of deadlineGoals) {
      rows.push({
        user_id: userId,
        type: 'goal_deadline',
        title: `Goal deadline soon: ${goal.title}`,
        body: `This goal has a deadline of ${goal.deadline}. Check your progress when you have a moment.`,
        link: '/app/goals',
      });
    }
  }

  if (rows.length > 0) {
    await db.from('notifications').insert(rows);
  }
}

/** Broadcasts an in-app notification to every active student. */
export async function notifyStudents(
  adminDb: SupabaseClient,
  payload: { title: string; body: string; link?: string; type?: string },
): Promise<void> {
  const type = payload.type ?? 'announcement';
  const { data: students } = await adminDb
    .from('profiles')
    .select('id')
    .eq('role', 'student')
    .eq('status', 'active');

  if (!students || students.length === 0) return;

  let recipients = students.map((student) => student.id as string);

  // Respect the two broadcast preferences. Daily reminders are handled
  // separately in ensureDailyReminders.
  if (type === 'announcement' || type === 'challenge') {
    const column = type === 'challenge' ? 'challenge_updates' : 'announcements';
    const disabled = new Set<string>();
    for (let i = 0; i < recipients.length; i += 200) {
      const chunk = recipients.slice(i, i + 200);
      const { data: prefs } = await adminDb
        .from('notification_preferences')
        .select(`user_id, ${column}`)
        .in('user_id', chunk);
      for (const pref of prefs ?? []) {
        if ((pref as Record<string, unknown>)[column] === false) disabled.add(pref.user_id as string);
      }
    }
    recipients = recipients.filter((id) => !disabled.has(id));
  }

  const rows = recipients.map((userId) => ({
    user_id: userId,
    type,
    title: payload.title,
    body: payload.body,
    link: payload.link ?? '/app/notifications',
  }));

  // Insert in chunks to stay within request limits.
  for (let i = 0; i < rows.length; i += 200) {
    await adminDb.from('notifications').insert(rows.slice(i, i + 200));
  }
}

/**
 * Returns whether a student still wants a given notification category.
 * Defaults to true when no preference row exists.
 */
export async function wantsNotification(
  db: SupabaseClient,
  userId: string,
  type: 'challenge' | 'announcement',
): Promise<boolean> {
  const column = type === 'challenge' ? 'challenge_updates' : 'announcements';
  const { data } = await db
    .from('notification_preferences')
    .select(column)
    .eq('user_id', userId)
    .maybeSingle();
  if (!data) return true;
  return (data as Record<string, unknown>)[column] !== false;
}

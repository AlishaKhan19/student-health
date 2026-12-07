import { z } from 'zod';

export const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the YYYY-MM-DD format')
  .refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)), 'Invalid date');

export const dateTime = z
  .string()
  .refine((value) => !Number.isNaN(Date.parse(value)), 'Invalid date/time');

export const tzOffsetSchema = z.coerce.number().int().min(-840).max(840).default(0);

export const rangeQuery = z.object({
  days: z.coerce.number().int().refine((v) => [7, 30, 90].includes(v), 'Use 7, 30 or 90 days').default(7),
  tzOffset: tzOffsetSchema,
});

export const loginSchema = z.object({
  identifier: z.string().trim().min(3, 'Enter your email or student ID').max(120),
  password: z.string().min(6, 'Password must be at least 6 characters').max(200),
});

export const profileUpdateSchema = z
  .object({
    full_name: z.string().trim().min(2).max(120).optional(),
    date_of_birth: isoDate.nullable().optional(),
    height_cm: z.coerce.number().min(50).max(260).nullable().optional(),
    avatar_url: z.string().url().max(2000).nullable().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, 'Nothing to update');

export const measurementSchema = z.object({
  height_cm: z.coerce.number().min(50, 'Height looks too small').max(260, 'Height looks too large'),
  weight_kg: z.coerce.number().min(20, 'Weight looks too small').max(400, 'Weight looks too large'),
  measured_on: isoDate.optional(),
});

export const waterSchema = z.object({
  amount_ml: z.coerce.number().int().min(10, 'Add at least 10 ml').max(5000, 'That is more than 5 litres'),
  logged_at: dateTime.optional(),
});

export const exerciseSchema = z.object({
  exercise_type: z.string().trim().min(2, 'Describe the activity').max(80),
  duration_minutes: z.coerce.number().int().min(1, 'At least 1 minute').max(600, 'Maximum 600 minutes'),
  performed_at: dateTime.optional(),
  notes: z.string().trim().max(500).nullable().optional(),
});

export const mealTypes = ['breakfast', 'lunch', 'dinner', 'snack'] as const;

export const nutritionSchema = z.object({
  meal_type: z.enum(mealTypes),
  description: z.string().trim().min(2, 'Describe the meal').max(300),
  calories_estimate: z.coerce.number().int().min(0).max(5000).nullable().optional(),
  logged_at: dateTime.optional(),
});

const goalBase = z.object({
  title: z.string().trim().min(3, 'Give the goal a short title').max(120),
  metric: z.enum(['water', 'exercise', 'weight', 'habit']),
  target_value: z.coerce.number().positive('Target must be greater than zero'),
  frequency: z.enum(['daily', 'weekly', 'once']).default('daily'),
  deadline: isoDate.nullable().optional(),
});

function validateSafeTarget(value: z.infer<typeof goalBase>, ctx: z.RefinementCtx) {
  const { metric, target_value: target } = value;
  if (metric === 'water' && (target < 500 || target > 5000)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['target_value'],
      message: 'Water targets must be between 500 ml and 5,000 ml. Extreme intake is not encouraged.',
    });
  }
  if (metric === 'exercise' && (target < 5 || target > 300)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['target_value'],
      message: 'Exercise targets must be between 5 and 300 minutes per period.',
    });
  }
  if (metric === 'weight' && (target < 20 || target > 400)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['target_value'], message: 'Enter a realistic weight in kg.' });
  }
  if (metric === 'habit' && (target < 1 || target > 31)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['target_value'],
      message: 'Habit targets are between 1 and 31 check-ins per period.',
    });
  }
}

export const goalCreateSchema = goalBase.superRefine(validateSafeTarget);

export const goalUpdateSchema = z
  .object({
    title: z.string().trim().min(3).max(120).optional(),
    target_value: z.coerce.number().positive().optional(),
    frequency: z.enum(['daily', 'weekly', 'once']).optional(),
    deadline: isoDate.nullable().optional(),
    status: z.enum(['active', 'completed', 'archived']).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, 'Nothing to update');

export const checkinSchema = z.object({
  date: isoDate.optional(),
});

export const challengeCreateSchema = z
  .object({
    title: z.string().trim().min(3).max(120),
    description: z.string().trim().min(10, 'Add a short description').max(1000),
    metric: z.enum(['water', 'exercise', 'habit', 'logging']),
    threshold_value: z.coerce.number().positive().nullable().optional(),
    duration_days: z.coerce.number().int().min(1).max(90),
    start_date: isoDate,
    end_date: isoDate,
    status: z.enum(['draft', 'published', 'inactive']).default('draft'),
  })
  .refine((value) => value.end_date >= value.start_date, {
    path: ['end_date'],
    message: 'End date must be on or after the start date',
  })
  .refine(
    (value) => value.metric === 'habit' || value.metric === 'logging' || (value.threshold_value ?? 0) > 0,
    { path: ['threshold_value'], message: 'A daily threshold is required for this metric' },
  )
  .refine((value) => value.metric !== 'water' || (value.threshold_value ?? 0) <= 5000, {
    path: ['threshold_value'],
    message: 'Water thresholds above 5,000 ml per day are not supported for safety',
  })
  .refine((value) => value.metric !== 'exercise' || (value.threshold_value ?? 0) <= 300, {
    path: ['threshold_value'],
    message: 'Exercise thresholds above 300 minutes per day are not supported for safety',
  });

export const challengeUpdateSchema = challengeCreateSchema;

export const announcementSchema = z.object({
  title: z.string().trim().min(3).max(160),
  body: z.string().trim().min(3).max(4000),
});

export const preferencesSchema = z.object({
  water_reminders: z.boolean().optional(),
  exercise_reminders: z.boolean().optional(),
  daily_log_reminders: z.boolean().optional(),
  goal_deadlines: z.boolean().optional(),
  challenge_updates: z.boolean().optional(),
  announcements: z.boolean().optional(),
});

export const adminStudentsQuery = z.object({
  search: z.string().trim().max(120).optional(),
  status: z.enum(['active', 'suspended', 'all']).default('all'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(5).max(50).default(10),
});

export const studentStatusSchema = z.object({
  status: z.enum(['active', 'suspended']),
});

export const assistantSchema = z.object({
  message: z.string().trim().min(1, 'Type a question').max(1000),
});

export const assistantHistorySchema = z.array(
  z.object({
    role: z.enum(['user', 'assistant']),
    content: z.string().trim().min(1).max(1000),
  }),
).max(8);

export type AssistantTurn = z.infer<typeof assistantHistorySchema>[number];

export const assistantMessageSchema = assistantSchema.extend({
  tzOffset: tzOffsetSchema,
  model: z.string().trim().max(120).optional(),
  history: assistantHistorySchema.optional(),
});

export const reportQuery = z.object({
  days: z.coerce.number().int().refine((v) => [7, 30, 90].includes(v)).default(30),
  tzOffset: tzOffsetSchema,
});

export const notificationsQuery = z.object({
  tzOffset: tzOffsetSchema,
  limit: z.coerce.number().int().min(1).max(100).default(30),
});

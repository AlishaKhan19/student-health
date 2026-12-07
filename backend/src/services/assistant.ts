import type { SupabaseClient } from '@supabase/supabase-js';
import { env } from '../config/env.js';
import { ApiError } from '../lib/errors.js';
import type { AssistantTurn } from '../validators/schemas.js';
import { bmiCategory, calculateBmi } from '../utils/bmi.js';
import { lastNDays, localDateKey } from '../utils/day.js';

export const ASSISTANT_DISCLAIMER =
  'This AI assistant provides general wellness information only. AI replies can be inaccurate. It is not a doctor and cannot diagnose conditions, interpret symptoms or prescribe treatment. If you feel unwell, contact your campus health service or a medical professional.';

export interface AssistantModel {
  id: string;
  label: string;
  category: string;
  description: string;
}

/** Models currently available on the user's Groq plan, grouped as "Reasoning". */
const MODEL_CATALOG: AssistantModel[] = [
  {
    id: 'openai/gpt-oss-120b',
    label: 'GPT-OSS 120B',
    category: 'Reasoning',
    description: 'Best quality — careful, detailed answers',
  },
  {
    id: 'openai/gpt-oss-20b',
    label: 'GPT-OSS 20B',
    category: 'Reasoning',
    description: 'Faster answers with good quality',
  },
  {
    id: 'qwen/qwen3.8-27b',
    label: 'Qwen 3.8 27B',
    category: 'Reasoning',
    description: 'Alternative reasoning style (preview model)',
  },
];

interface WellnessSummary {
  waterTotalMl: number;
  waterGoalMl: number | null;
  waterDays: number;
  exerciseMinutes: number;
  exerciseDays: number;
  mealCount: number;
  checkinCount: number;
  activeGoals: { title: string; metric: string; progressHint: string }[];
  latestBmi: number | null;
  latestWeight: number | null;
  heightCm: number | null;
  joinedChallenges: number;
}

async function loadSummary(db: SupabaseClient, userId: string, tzOffset: number): Promise<WellnessSummary> {
  const { start, end } = lastNDays(7, tzOffset);
  const startDateKey = localDateKey(start, tzOffset);
  const startIso = start.toISOString();
  const endIso = end.toISOString();

  const [water, exercise, meals, measurement, goals, checkins, participation, profile] = await Promise.all([
    db.from('water_logs').select('amount_ml, logged_at').eq('user_id', userId)
      .gte('logged_at', startIso).lt('logged_at', endIso),
    db.from('exercise_logs').select('duration_minutes, performed_at').eq('user_id', userId)
      .gte('performed_at', startIso).lt('performed_at', endIso),
    db.from('nutrition_logs').select('id').eq('user_id', userId)
      .gte('logged_at', startIso).lt('logged_at', endIso),
    db.from('health_measurements').select('weight_kg, height_cm, measured_on')
      .eq('user_id', userId).order('measured_on', { ascending: false }).limit(1),
    db.from('goals').select('title, metric, target_value, frequency').eq('user_id', userId)
      .eq('status', 'active').limit(10),
    db.from('goal_checkins').select('completed_on').eq('user_id', userId)
      .gte('completed_on', startDateKey),
    db.from('challenge_participants').select('id').eq('user_id', userId).eq('status', 'active'),
    db.from('profiles').select('height_cm').eq('id', userId).maybeSingle(),
  ]);

  const waterRows = water.data ?? [];
  const exerciseRows = exercise.data ?? [];
  const waterDays = new Set(waterRows.map((r) => localDateKey(r.logged_at as string, tzOffset))).size;
  const exerciseDays = new Set(exerciseRows.map((r) => localDateKey(r.performed_at as string, tzOffset))).size;

  const latestMeasurement = measurement.data?.[0];
  const heightCm = Number(profile.data?.height_cm ?? latestMeasurement?.height_cm ?? 0) || null;
  const latestWeight = latestMeasurement ? Number(latestMeasurement.weight_kg) : null;

  const goalRows = goals.data ?? [];
  const waterGoal = goalRows.find((goal) => goal.metric === 'water');

  return {
    waterTotalMl: waterRows.reduce((sum, r) => sum + Number(r.amount_ml), 0),
    waterGoalMl: waterGoal ? Number(waterGoal.target_value) : null,
    waterDays,
    exerciseMinutes: exerciseRows.reduce((sum, r) => sum + Number(r.duration_minutes), 0),
    exerciseDays,
    mealCount: (meals.data ?? []).length,
    checkinCount: (checkins.data ?? []).length,
    activeGoals: goalRows.map((goal) => ({
      title: goal.title,
      metric: goal.metric,
      progressHint: `${goal.target_value} ${goal.metric === 'water' ? 'ml' : goal.metric === 'exercise' ? 'minutes' : ''} ${goal.frequency}`.trim(),
    })),
    latestBmi: latestWeight && heightCm ? calculateBmi(latestWeight, heightCm) : null,
    latestWeight,
    heightCm,
    joinedChallenges: (participation.data ?? []).length,
  };
}

function summaryText(summary: WellnessSummary): string {
  const bmiLine = summary.latestBmi
    ? `Latest BMI ${summary.latestBmi} (${bmiCategory(summary.latestBmi)}), latest weight ${summary.latestWeight} kg.`
    : 'No height/weight measurement recorded yet.';
  return [
    `Last 7 days: water ${summary.waterTotalMl} ml across ${summary.waterDays} days.`,
    `Exercise ${summary.exerciseMinutes} minutes across ${summary.exerciseDays} days.`,
    `Meals logged: ${summary.mealCount}. Habit check-ins: ${summary.checkinCount}.`,
    `Active goals: ${summary.activeGoals.map((goal) => goal.title).join(', ') || 'none'}.`,
    `Joined challenges: ${summary.joinedChallenges}.`,
    bmiLine,
  ].join(' ');
}

function allowedModelIds(): string[] {
  const configured = env.AI_MODELS?.split(',')
    .map((id) => id.trim())
    .filter(Boolean);
  return configured?.length ? [...new Set(configured)] : MODEL_CATALOG.map((model) => model.id);
}

function chatCompletionsUrl(): string {
  const fallback = env.AI_PROVIDER === 'xai' ? 'https://api.x.ai/v1' : 'https://api.groq.com/openai/v1';
  const base = (env.AI_BASE_URL ?? fallback).replace(/\/$/, '');
  return `${base}/chat/completions`;
}

/** Public configuration for the model picker. The API key is never returned. */
export function listAssistantModels(): {
  enabled: boolean;
  provider: string;
  defaultModel: string;
  models: AssistantModel[];
} {
  const ids = allowedModelIds();
  const models = ids.map((id) =>
    MODEL_CATALOG.find((model) => model.id === id) ?? {
      id,
      label: id,
      category: 'Custom',
      description: 'Configured model',
    },
  );
  const defaultModel = ids.includes(env.AI_MODEL) ? env.AI_MODEL : ids[0];

  return {
    enabled: Boolean(env.AI_API_KEY),
    provider: env.AI_PROVIDER,
    defaultModel,
    models,
  };
}

async function askAi(
  message: string,
  summary: WellnessSummary,
  model: string,
  history: AssistantTurn[],
): Promise<string> {
  if (!env.AI_API_KEY) {
    throw new ApiError(503, 'The AI assistant is not configured yet. Please contact an administrator.', 'INTERNAL');
  }
  if (!allowedModelIds().includes(model)) {
    throw new ApiError(400, 'That model is not available for this assistant.', 'BAD_REQUEST');
  }

  let response: Response;
  try {
    response = await fetch(chatCompletionsUrl(), {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.AI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        temperature: 0.4,
        max_tokens: 350,
        messages: [
          {
            role: 'system',
            content:
              'You are a supportive student wellness assistant. Give general, evidence-informed wellness guidance. Never diagnose, never prescribe medicine, never claim to know the user medically, and encourage professional help for concerns. Keep replies under 140 words. Use the supplied recorded data when relevant and do not invent numbers.',
          },
          { role: 'system', content: `Student's recorded data — ${summaryText(summary)}` },
          ...history.map((turn) => ({ role: turn.role, content: turn.content })),
          { role: 'user', content: message },
        ],
      }),
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new ApiError(503, 'The AI assistant could not be reached. Please try again shortly.', 'INTERNAL');
  }

  if (!response.ok) {
    throw new ApiError(502, 'The AI assistant could not answer right now. Please try again shortly.', 'INTERNAL');
  }

  const json = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const reply = json.choices?.[0]?.message?.content?.trim() ?? '';
  if (!reply) {
    throw new ApiError(502, 'The AI assistant returned an empty answer. Please try again.', 'INTERNAL');
  }
  return reply;
}

export async function replyToAssistant(
  db: SupabaseClient,
  userId: string,
  options: {
    message: string;
    tzOffset: number;
    model?: string;
    history?: AssistantTurn[];
  },
): Promise<{ reply: string; model: string; disclaimer: string }> {
  const { message, tzOffset, history = [] } = options;
  const summary = await loadSummary(db, userId, tzOffset);
  const model = options.model ?? listAssistantModels().defaultModel;
  const reply = await askAi(message, summary, model, history.slice(-8));

  return { reply, model, disclaimer: ASSISTANT_DISCLAIMER };
}

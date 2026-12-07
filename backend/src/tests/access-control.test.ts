import { describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import { assertAdmin, parseBearer } from '../middleware/auth.js';
import { ApiError } from '../lib/errors.js';
import { bmiCategory, calculateBmi } from '../utils/bmi.js';
import { challengeStatusLabel } from '../services/challenges.js';
import {
  challengeCreateSchema,
  goalCreateSchema,
  profileUpdateSchema,
} from '../validators/schemas.js';
import { addDaysKey, daysBetweenKeys, localDateKey, todayKey } from '../utils/day.js';

describe('authentication and authorization', () => {
  it('rejects protected endpoints without a bearer token', async () => {
    const response = await request(app).get('/api/profile');
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects admin endpoints without a bearer token', async () => {
    const response = await request(app).get('/api/admin/overview');
    expect(response.status).toBe(401);
  });

  it('rejects a malformed login body', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .send({ identifier: 'a', password: '123' });
    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('refuses admin access for a student profile', () => {
    expect(() => assertAdmin({ role: 'student', status: 'active' })).toThrowError(ApiError);
  });

  it('refuses admin access for a suspended admin', () => {
    expect(() => assertAdmin({ role: 'admin', status: 'suspended' })).toThrowError(ApiError);
  });

  it('allows an active admin', () => {
    expect(() => assertAdmin({ role: 'admin', status: 'active' })).not.toThrow();
  });

  it('parses bearer tokens defensively', () => {
    expect(parseBearer(undefined)).toBeNull();
    expect(parseBearer('Basic abc')).toBeNull();
    expect(parseBearer('Bearer')).toBeNull();
    expect(parseBearer('Bearer token-123')).toBe('token-123');
  });

  it('returns a generic 404 for unknown API routes', async () => {
    const response = await request(app).get('/api/definitely-not-real');
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });
});

describe('input validation and privilege escalation protection', () => {
  it('strips role and status from profile updates', () => {
    const parsed = profileUpdateSchema.parse({
      full_name: 'Alex Student',
      role: 'admin',
      status: 'suspended',
    });
    expect(parsed).toEqual({ full_name: 'Alex Student' });
    expect('role' in parsed).toBe(false);
    expect('status' in parsed).toBe(false);
  });

  it('rejects unsafe water goals', () => {
    const result = goalCreateSchema.safeParse({
      title: 'Extreme hydration',
      metric: 'water',
      target_value: 9000,
      frequency: 'daily',
    });
    expect(result.success).toBe(false);
  });

  it('accepts a reasonable water goal', () => {
    const result = goalCreateSchema.safeParse({
      title: 'Drink two litres',
      metric: 'water',
      target_value: 2000,
      frequency: 'daily',
    });
    expect(result.success).toBe(true);
  });

  it('rejects a challenge whose end date precedes the start', () => {
    const result = challengeCreateSchema.safeParse({
      title: 'Bad dates',
      description: 'This challenge has invalid dates.',
      metric: 'logging',
      duration_days: 7,
      start_date: '2026-05-10',
      end_date: '2026-05-01',
      status: 'draft',
    });
    expect(result.success).toBe(false);
  });

  it('rejects unsafe water challenge thresholds', () => {
    const result = challengeCreateSchema.safeParse({
      title: 'Too much water',
      description: 'Drink far too much water every single day.',
      metric: 'water',
      threshold_value: 7000,
      duration_days: 7,
      start_date: '2026-05-01',
      end_date: '2026-05-07',
      status: 'draft',
    });
    expect(result.success).toBe(false);
  });

  it('accepts a habit challenge without a threshold', () => {
    const result = challengeCreateSchema.safeParse({
      title: 'Habit streak',
      description: 'Check in a habit on five days.',
      metric: 'habit',
      duration_days: 7,
      start_date: '2026-05-01',
      end_date: '2026-05-07',
      status: 'published',
    });
    expect(result.success).toBe(true);
  });
});

describe('health calculations and date helpers', () => {
  it('calculates BMI correctly', () => {
    expect(calculateBmi(70, 175)).toBe(22.86);
    expect(calculateBmi(0, 175)).toBeNull();
  });

  it('categorises BMI', () => {
    expect(bmiCategory(17)).toBe('Underweight');
    expect(bmiCategory(22)).toBe('Normal weight');
    expect(bmiCategory(27)).toBe('Overweight');
    expect(bmiCategory(35)).toBe('Obesity');
    expect(bmiCategory(null)).toBeNull();
  });

  it('handles local dates and offsets', () => {
    // UTC+2 => getTimezoneOffset() returns -120
    expect(localDateKey('2026-05-01T22:30:00.000Z', -120)).toBe('2026-05-02');
    expect(localDateKey('2026-05-01T22:30:00.000Z', 0)).toBe('2026-05-01');
    expect(addDaysKey('2026-02-28', 1)).toBe('2026-03-01');
    expect(daysBetweenKeys('2026-05-01', '2026-05-07')).toBe(6);
    expect(todayKey(0)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('labels challenge windows from the student local date', () => {
    expect(challengeStatusLabel('draft', '2026-05-01', '2026-05-07', '2026-05-03')).toBe('Draft');
    expect(challengeStatusLabel('inactive', '2026-05-01', '2026-05-07', '2026-05-03')).toBe('Inactive');
    expect(challengeStatusLabel('published', '2026-05-05', '2026-05-11', '2026-05-03')).toBe('Upcoming');
    expect(challengeStatusLabel('published', '2026-05-01', '2026-05-07', '2026-05-03')).toBe('Active');
    expect(challengeStatusLabel('published', '2026-05-01', '2026-05-07', '2026-05-08')).toBe('Ended');
    expect(challengeStatusLabel('published', '2026-05-01', '2026-05-07', '2026-05-01')).toBe('Active');
    expect(challengeStatusLabel('published', '2026-05-01', '2026-05-07', '2026-05-07')).toBe('Active');
  });
});

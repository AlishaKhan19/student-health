import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { ApiError } from '../lib/errors.js';
import { adminDb, userDb } from '../config/supabase.js';
import type { Profile } from '../types.js';

export function parseBearer(header: string | undefined): string | null {
  if (!header) return null;
  const [scheme, token] = header.split(' ');
  if (!token || scheme?.toLowerCase() !== 'bearer') return null;
  return token.trim() || null;
}

export const requireAuth: RequestHandler = async (req: Request, _res: Response, next: NextFunction) => {
  try {
    const token = parseBearer(req.headers.authorization);
    if (!token) {
      throw new ApiError(401, 'Sign in to continue.', 'UNAUTHORIZED');
    }

    // Always verify the JWT with Supabase. We never trust the browser's claims.
    const { data, error } = await adminDb.auth.getUser(token);
    if (error || !data.user) {
      throw new ApiError(401, 'Your session has expired. Please sign in again.', 'UNAUTHORIZED');
    }

    const { data: profile, error: profileError } = await adminDb
      .from('profiles')
      .select('*')
      .eq('id', data.user.id)
      .maybeSingle();

    if (profileError) throw new ApiError(500, 'Could not load your profile.', 'INTERNAL');
    if (!profile) throw new ApiError(403, 'No profile is linked to this account.', 'FORBIDDEN');
    if (profile.status !== 'active') {
      throw new ApiError(403, 'This account has been suspended.', 'FORBIDDEN');
    }

    req.auth = {
      token,
      user: { id: data.user.id, email: data.user.email ?? '' },
      profile: profile as Profile,
      db: userDb(token),
    };
    next();
  } catch (error) {
    next(error);
  }
};

/** Pure role check, exported so it can be unit tested without HTTP. */
export function assertAdmin(profile: Pick<Profile, 'role' | 'status'>): void {
  if (profile.role !== 'admin' || profile.status !== 'active') {
    throw new ApiError(403, 'Administrator access is required.', 'FORBIDDEN');
  }
}

export const requireAdmin: RequestHandler = (req: Request, _res: Response, next: NextFunction) => {
  try {
    if (!req.auth) throw new ApiError(401, 'Sign in to continue.', 'UNAUTHORIZED');
    assertAdmin(req.auth.profile);
    next();
  } catch (error) {
    next(error);
  }
};

export const requireStudent: RequestHandler = (req: Request, _res: Response, next: NextFunction) => {
  try {
    if (!req.auth) throw new ApiError(401, 'Sign in to continue.', 'UNAUTHORIZED');
    if (req.auth.profile.role !== 'student') {
      throw new ApiError(403, 'This area is for students.', 'FORBIDDEN');
    }
    next();
  } catch (error) {
    next(error);
  }
};

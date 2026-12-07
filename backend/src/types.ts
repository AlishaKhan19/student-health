import type { Request } from 'express';
import type { SupabaseClient } from '@supabase/supabase-js';

export type Role = 'student' | 'admin';
export type AccountStatus = 'active' | 'suspended';

export interface Profile {
  id: string;
  full_name: string;
  student_id: string;
  university_email: string;
  role: Role;
  avatar_url: string | null;
  date_of_birth: string | null;
  height_cm: number | null;
  status: AccountStatus;
  created_at: string;
  updated_at: string;
}

export interface AuthContext {
  token: string;
  user: { id: string; email: string };
  profile: Profile;
  db: SupabaseClient;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

/** Narrowed request used inside authenticated route handlers. */
export type AuthedRequest = Request & { auth: AuthContext };

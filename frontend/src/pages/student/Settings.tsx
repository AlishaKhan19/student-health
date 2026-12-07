import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, KeyRound, Lock, LogOut, ShieldCheck, UserRound } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { get, patch } from '@/lib/api';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import {
  Alert,
  Badge,
  Button,
  Card,
  Field,
  Input,
  PageHeader,
  SectionTitle,
} from '@/components/ui';
import type { Preferences } from '@/types';

const PREFERENCE_LABELS: { key: keyof Omit<Preferences, 'user_id'>; label: string; description: string }[] = [
  { key: 'water_reminders', label: 'Water reminders', description: 'A daily in-app nudge if you have not logged water.' },
  { key: 'exercise_reminders', label: 'Exercise reminders', description: 'A daily in-app nudge about movement.' },
  { key: 'daily_log_reminders', label: 'Daily logging reminders', description: 'A reminder to record something each day.' },
  { key: 'goal_deadlines', label: 'Goal deadlines', description: 'Updates when a goal deadline is close.' },
  { key: 'challenge_updates', label: 'Challenge updates', description: 'New challenges and completion messages.' },
  { key: 'announcements', label: 'University announcements', description: 'Wellness announcements from your university.' },
];

export default function Settings() {
  const { profile, signOut } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [password, setPassword] = useState({ next: '', confirm: '' });
  const [prefs, setPrefs] = useState<Record<string, boolean>>({});

  const { data } = useQuery({
    queryKey: ['notification-preferences'],
    queryFn: () => get<{ preferences: Preferences }>('/notifications/preferences'),
  });

  useEffect(() => {
    if (data?.preferences) {
      const next: Record<string, boolean> = {};
      for (const item of PREFERENCE_LABELS) next[item.key] = Boolean(data.preferences[item.key]);
      setPrefs(next);
    }
  }, [data?.preferences]);

  const savePrefs = useMutation({
    mutationFn: () => patch<{ preferences: Preferences }>('/notifications/preferences', prefs),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notification-preferences'] });
      toast.success('Notification preferences saved.');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  async function changePassword(event: FormEvent) {
    event.preventDefault();
    if (password.next.length < 8) {
      toast.error('Use at least 8 characters.');
      return;
    }
    if (password.next !== password.confirm) {
      toast.error('Passwords do not match.');
      return;
    }
    const { error } = await supabase.auth.updateUser({ password: password.next });
    if (error) {
      toast.error(error.message);
      return;
    }
    setPassword({ next: '', confirm: '' });
    toast.success('Password updated.');
  }

  async function handleSignOut() {
    await signOut();
    navigate('/', { replace: true });
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" description="Manage your account, reminders and privacy preferences." />

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Account */}
        <Card className="p-5">
          <SectionTitle title="Account" description="Your student account details" />
          <div className="flex items-center gap-3">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-100 text-emerald-800">
              <UserRound className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="truncate font-semibold text-ink">{profile?.full_name}</p>
              <p className="truncate text-xs text-slate-500">{profile?.university_email}</p>
            </div>
            <Badge tone="emerald" className="ml-auto capitalize">{profile?.role}</Badge>
          </div>

          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between border-b border-slate-100 py-1.5">
              <dt className="text-slate-500">Student ID</dt>
              <dd className="font-medium text-slate-800">{profile?.student_id}</dd>
            </div>
            <div className="flex justify-between border-b border-slate-100 py-1.5">
              <dt className="text-slate-500">Account status</dt>
              <dd className="font-medium capitalize text-slate-800">{profile?.status}</dd>
            </div>
            <div className="flex justify-between py-1.5">
              <dt className="text-slate-500">Member since</dt>
              <dd className="font-medium text-slate-800">
                {profile?.created_at ? new Date(profile.created_at).toLocaleDateString() : '—'}
              </dd>
            </div>
          </dl>

          <Link to="/app/profile" className="mt-4 inline-flex text-sm font-semibold text-emerald-700 hover:underline">
            Edit profile and measurements
          </Link>
        </Card>

        {/* Password */}
        <Card className="p-5">
          <SectionTitle title="Password" description="Use a strong, unique password" />
          <form onSubmit={changePassword} className="space-y-4">
            <Field label="New password" htmlFor="new_password" hint="At least 8 characters">
              <Input
                id="new_password"
                type="password"
                autoComplete="new-password"
                value={password.next}
                onChange={(event) => setPassword((current) => ({ ...current, next: event.target.value }))}
              />
            </Field>
            <Field label="Confirm new password" htmlFor="confirm_password">
              <Input
                id="confirm_password"
                type="password"
                autoComplete="new-password"
                value={password.confirm}
                onChange={(event) => setPassword((current) => ({ ...current, confirm: event.target.value }))}
              />
            </Field>
            <Button type="submit" variant="secondary" className="w-full">
              <KeyRound className="h-4 w-4" /> Update password
            </Button>
          </form>
          <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
            Authentication is handled by Supabase Auth. Your password is never stored by the Student Health API.
          </p>
        </Card>
      </div>

      {/* Notifications */}
      <Card className="p-5">
        <SectionTitle
          title="Notifications"
          description="Choose which in-app reminders you receive"
          action={<Badge tone="slate"><Bell className="h-3.5 w-3.5" /> In-app only</Badge>}
        />
        <div className="grid gap-2 sm:grid-cols-2">
          {PREFERENCE_LABELS.map((item) => (
            <label
              key={item.key}
              className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-100 px-3.5 py-3 transition hover:border-emerald-200 hover:bg-emerald-50/30"
            >
              <input
                type="checkbox"
                checked={Boolean(prefs[item.key])}
                onChange={(event) => setPrefs((current) => ({ ...current, [item.key]: event.target.checked }))}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              <span>
                <span className="block text-sm font-medium text-slate-800">{item.label}</span>
                <span className="block text-xs leading-relaxed text-slate-500">{item.description}</span>
              </span>
            </label>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            Reminders appear inside the app only. No push, email or SMS messages are sent.
          </p>
          <Button onClick={() => savePrefs.mutate()} loading={savePrefs.isPending}>
            Save preferences
          </Button>
        </div>
      </Card>

      {/* Privacy */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <SectionTitle title="Privacy & security" description="How your records are protected" />
          <ul className="space-y-3 text-sm text-slate-600">
            <li className="flex items-start gap-2">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              Row-level security means other students cannot read your health records, even if they call the API
              directly.
            </li>
            <li className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              Roles are enforced on the server and in the database. The browser cannot promote an account to admin.
            </li>
            <li className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              Administrators see aggregate engagement figures and basic account details — not your individual health
              entries.
            </li>
          </ul>
        </Card>

        <Card className="p-5">
          <SectionTitle title="Your data" description="Control and removal" />
          <p className="text-sm leading-relaxed text-slate-600">
            You can delete individual water, exercise, meal, goal and measurement entries from their respective
            screens at any time.
          </p>
          <Alert tone="info" className="mt-3" title="Full account deletion">
            To permanently remove your account and all associated health records, contact your university support
            team. They can verify your identity and complete the deletion — this app does not offer one-click
            self-deletion because it cannot verify identity on its own.
          </Alert>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="secondary" onClick={handleSignOut}>
              <LogOut className="h-4 w-4" /> Sign out
            </Button>
          </div>
        </Card>
      </div>

      <p className="text-center text-xs leading-relaxed text-slate-400">
        Student Health is a general wellness tool. It does not diagnose, treat or replace professional medical advice.
      </p>
    </div>
  );
}

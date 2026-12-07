import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import AuthShell from '@/components/AuthShell';
import { Alert, Button, Field, Input } from '@/components/ui';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Register() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    studentId: '',
    password: '',
    confirm: '',
  });
  const [accepted, setAccepted] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function update(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function validate(): boolean {
    const next: Record<string, string> = {};
    if (form.fullName.trim().length < 2) next.fullName = 'Enter your full name.';
    if (!EMAIL_PATTERN.test(form.email.trim())) next.email = 'Enter a valid university email.';
    if (form.studentId.trim().length < 2) next.studentId = 'Enter your student ID.';
    if (form.password.length < 8) next.password = 'Use at least 8 characters.';
    if (form.confirm !== form.password) next.confirm = 'Passwords do not match.';
    if (!accepted) next.accepted = 'Please accept the wellness disclaimer to continue.';
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!validate()) return;

    setSubmitting(true);
    try {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: form.email.trim(),
        password: form.password,
        options: {
          data: {
            full_name: form.fullName.trim(),
            student_id: form.studentId.trim(),
          },
        },
      });

      if (signUpError) {
        if (/already registered|already exists/i.test(signUpError.message)) {
          setError('An account with this email already exists. Try signing in instead.');
        } else if (/database error|failed to (create|save)|duplicate key|unique constraint/i.test(signUpError.message)) {
          // The profile trigger enforces unique student IDs and emails. Supabase
          // reports this as a generic database error, so explain it in plain language.
          setError('That student ID or email is already in use. Choose a different student ID, or sign in instead.');
        } else {
          setError(signUpError.message);
        }
        return;
      }

      if (data.session) {
        toast.success('Account created. Welcome to Student Health.');
        navigate('/app', { replace: true });
        return;
      }

      toast.success('Check your email for a confirmation link to finish signing up.');
      navigate(`/confirm-email?email=${encodeURIComponent(form.email.trim())}`, { replace: true });
    } catch {
      setError('Could not create your account. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="Use your university email so your wellness records stay linked to you."
      footer={
        <>
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-emerald-700 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      {!isSupabaseConfigured && (
        <Alert tone="warning" title="Supabase is not configured" className="mb-4">
          Add your project URL and anon key to <code>frontend/.env.local</code>, then restart the dev server.
        </Alert>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error && <Alert tone="error">{error}</Alert>}

        <Field label="Full name" htmlFor="fullName" error={errors.fullName} required>
          <Input
            id="fullName"
            autoComplete="name"
            placeholder="Alex Morgan"
            value={form.fullName}
            onChange={(event) => update('fullName', event.target.value)}
            invalid={Boolean(errors.fullName)}
          />
        </Field>

        <Field label="University email" htmlFor="email" error={errors.email} required>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@university.edu"
            value={form.email}
            onChange={(event) => update('email', event.target.value)}
            invalid={Boolean(errors.email)}
          />
        </Field>

        <Field label="Student ID" htmlFor="studentId" error={errors.studentId} hint="Used for sign-in. It is never shown to other students." required>
          <Input
            id="studentId"
            placeholder="STU-2026-001"
            value={form.studentId}
            onChange={(event) => update('studentId', event.target.value)}
            invalid={Boolean(errors.studentId)}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Password" htmlFor="password" error={errors.password} hint="At least 8 characters">
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              value={form.password}
              onChange={(event) => update('password', event.target.value)}
              invalid={Boolean(errors.password)}
            />
          </Field>
          <Field label="Confirm password" htmlFor="confirm" error={errors.confirm}>
            <Input
              id="confirm"
              type="password"
              autoComplete="new-password"
              value={form.confirm}
              onChange={(event) => update('confirm', event.target.value)}
              invalid={Boolean(errors.confirm)}
            />
          </Field>
        </div>

        <div>
          <label className="flex items-start gap-2.5 text-xs leading-relaxed text-slate-600">
            <input
              type="checkbox"
              checked={accepted}
              onChange={(event) => setAccepted(event.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            <span>
              I understand Student Health is a general wellness tool and does not provide medical advice,
              diagnosis or treatment.
            </span>
          </label>
          {errors.accepted && <p className="mt-1 text-xs font-medium text-rose-600">{errors.accepted}</p>}
        </div>

        <Button type="submit" className="w-full" loading={submitting}>
          {!submitting && <UserPlus className="h-4 w-4" />}
          Create account
        </Button>
      </form>
    </AuthShell>
  );
}

import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, KeyRound } from 'lucide-react';
import { toast } from 'sonner';
import AuthShell from '@/components/AuthShell';
import { Alert, Button, Field, Input } from '@/components/ui';
import { supabase } from '@/lib/supabase';

export default function ResetPassword() {
  const navigate = useNavigate();
  const [ready, setReady] = useState<boolean | null>(null);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    supabase.auth
      .getSession()
      .then(({ data }) => setReady(Boolean(data.session)))
      .catch(() => setReady(false));

    const { data: subscription } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY' || session) setReady(true);
    });
    return () => subscription.subscription.unsubscribe();
  }, []);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError('Use at least 8 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        setError(updateError.message);
        return;
      }
      setDone(true);
      toast.success('Password updated.');
    } catch {
      setError('Could not update your password. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      title="Choose a new password"
      subtitle="Pick something you have not used before."
      footer={
        <>
          Need help?{' '}
          <Link to="/login" className="font-semibold text-emerald-700 hover:underline">
            Back to sign in
          </Link>
        </>
      }
    >
      {done ? (
        <div className="space-y-4">
          <Alert tone="success" title="Password updated">
            Your new password is active. You can continue to your dashboard.
          </Alert>
          <Button className="w-full" onClick={() => navigate('/app', { replace: true })}>
            <CheckCircle2 className="h-4 w-4" /> Continue to dashboard
          </Button>
        </div>
      ) : ready === false ? (
        <div className="space-y-4">
          <Alert tone="warning" title="This link is not active">
            Open the reset link from your email on this device, or request a new one.
          </Alert>
          <Link
            to="/forgot-password"
            className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-emerald-600 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            Request a new link
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {error && <Alert tone="error">{error}</Alert>}

          <Field label="New password" htmlFor="password" hint="At least 8 characters" required>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoFocus
            />
          </Field>

          <Field label="Confirm new password" htmlFor="confirm" required>
            <Input
              id="confirm"
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
            />
          </Field>

          <Button type="submit" className="w-full" loading={submitting} disabled={ready === null}>
            {!submitting && <KeyRound className="h-4 w-4" />}
            Update password
          </Button>
        </form>
      )}
    </AuthShell>
  );
}

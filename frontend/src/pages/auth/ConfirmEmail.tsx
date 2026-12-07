import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LogIn, MailCheck } from 'lucide-react';
import { toast } from 'sonner';
import AuthShell from '@/components/AuthShell';
import { Alert, Button, Field, Input } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';

export default function ConfirmEmail() {
  const { session } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const initialEmail = params.get('email') ?? '';
  const [email, setEmail] = useState(initialEmail);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resendIn, setResendIn] = useState(0);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = window.setInterval(() => setResendIn((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [resendIn]);

  // Opening Supabase's confirmation link in this browser creates a session.
  // When that happens there is nothing left for the user to do on this page.
  useEffect(() => {
    if (session) navigate('/app', { replace: true });
  }, [session, navigate]);

  async function resend() {
    const target = email.trim();
    if (!target) {
      setError('Enter the email you registered with so we can send a new confirmation link.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const { error: resendError } = await supabase.auth.resend({ type: 'signup', email: target });
      if (resendError) {
        setError(resendError.message);
        return;
      }
      setResendIn(60);
      toast.success('A new confirmation link is on its way.');
    } catch {
      setError('Could not send the confirmation email. Check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      title="Confirm your email"
      subtitle="Open the confirmation link we sent to your university email. That is all you need to do."
      footer={
        <>
          Wrong email?{' '}
          <Link to="/register" className="font-semibold text-emerald-700 hover:underline">
            Start again
          </Link>
        </>
      }
    >
      <div className="mb-5 flex justify-center">
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
          <MailCheck className="h-7 w-7" />
        </span>
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      <div className="space-y-4">
        <p className="text-sm leading-relaxed text-slate-600">
          We sent a confirmation link to{' '}
          <strong className="text-ink">{initialEmail || 'your email address'}</strong>. Open it in this
          browser to activate your account. If you opened it on another device, come back here and sign in.
        </p>

        <Field label="Email address" htmlFor="email" hint="Correct this if you made a typo.">
          <Input
            id="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@university.edu"
          />
        </Field>

        <Button type="button" className="w-full" onClick={resend} loading={submitting} disabled={resendIn > 0}>
          {!submitting && <MailCheck className="h-4 w-4" />}
          {resendIn > 0 ? `Resend link in ${resendIn}s` : 'Resend confirmation email'}
        </Button>

        <Link
          to="/login"
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:border-emerald-200 hover:text-emerald-800"
        >
          <LogIn className="h-4 w-4" />
          I already confirmed — go to sign in
        </Link>
      </div>

      <div className="mt-5 space-y-2 rounded-xl bg-slate-50 px-3 py-2.5 text-xs leading-relaxed text-slate-500">
        <p>Did not receive the email? Check your spam folder, then resend the link above.</p>
        <p>
          Your project sends a confirmation link rather than a six-digit code. Opening that link verifies
          your account — there is no code to enter here.
        </p>
      </div>
    </AuthShell>
  );
}

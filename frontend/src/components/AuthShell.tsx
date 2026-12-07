import { Link } from 'react-router-dom';
import type { ReactNode } from 'react';
import { ArrowLeft, CheckCircle2, HeartPulse, Lock, ShieldCheck } from 'lucide-react';
import { Logo } from '@/components/ui';

const POINTS = [
  'Record water, movement, meals and measurements in one place',
  'Build realistic habits with daily check-ins and streaks',
  'See trends, join challenges and export a health report',
];

export default function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-canvas lg:grid lg:grid-cols-2">
      {/* Brand panel */}
      <aside className="relative hidden overflow-hidden bg-emerald-900 p-10 text-emerald-50 lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-emerald-700/50 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-teal-600/30 blur-3xl" />
        <div className="relative">
          <Link to="/" className="inline-flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/15 text-white">
              <HeartPulse className="h-5 w-5" />
            </span>
            <span className="text-[15px] font-bold tracking-tight text-white">
              Student<span className="text-emerald-300">Health</span>
            </span>
          </Link>
          <h2 className="mt-16 max-w-sm text-3xl font-bold leading-tight text-white">
            Small daily actions, visible progress.
          </h2>
          <ul className="mt-8 space-y-3">
            {POINTS.map((point) => (
              <li key={point} className="flex items-start gap-2.5 text-sm text-emerald-100">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                {point}
              </li>
            ))}
          </ul>
        </div>
        <div className="relative space-y-2 text-xs text-emerald-200/90">
          <p className="flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5" /> Your health records are private to your account.
          </p>
          <p className="flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5" /> General wellness only — never a substitute for medical care.
          </p>
        </div>
      </aside>

      {/* Form panel */}
      <main className="flex min-h-screen flex-col px-4 py-6 sm:px-8 lg:justify-center">
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center lg:flex-none">
          <div className="mb-6 flex items-center justify-between lg:hidden">
            <Link to="/" aria-label="Student Health home">
              <Logo />
            </Link>
            <Link to="/" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Back to home">
              <ArrowLeft className="h-5 w-5" />
            </Link>
          </div>

          <div className="rounded-[22px] border border-slate-200/80 bg-white p-6 shadow-sm sm:p-8">
            <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
            <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>
            <div className="mt-6">{children}</div>
          </div>

          {footer && <div className="mt-5 text-center text-sm text-slate-600">{footer}</div>}

          <Link
            to="/"
            className="mt-6 hidden items-center gap-1.5 self-center text-xs font-medium text-slate-500 hover:text-emerald-700 lg:inline-flex"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to home
          </Link>
        </div>
      </main>
    </div>
  );
}

import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Droplets,
  HeartPulse,
  LineChart,
  Lock,
  Sparkles,
  Target,
  Trophy,
  UserRound,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Logo } from '@/components/ui';

const FEATURES = [
  {
    icon: <Droplets className="h-5 w-5" />,
    title: 'Daily health tracking',
    description: 'Log water, exercise, meals and weight in seconds — everything stays in one place.',
  },
  {
    icon: <LineChart className="h-5 w-5" />,
    title: 'Personal analytics',
    description: 'See weekly and monthly trends for hydration, movement and habits with clear charts.',
  },
  {
    icon: <Target className="h-5 w-5" />,
    title: 'Goals and habits',
    description: 'Set realistic wellness goals, check in daily and build streaks that actually last.',
  },
  {
    icon: <Trophy className="h-5 w-5" />,
    title: 'Wellness challenges',
    description: 'Join challenges published by your university and track your progress automatically.',
  },
  {
    icon: <UserRound className="h-5 w-5" />,
    title: 'BMI and measurements',
    description: 'Understand your BMI history with context — a screening measure, never a diagnosis.',
  },
  {
    icon: <Sparkles className="h-5 w-5" />,
    title: 'Wellness assistant',
    description: 'Ask general wellness questions and get insights based on the data you recorded.',
  },
];

const STEPS = [
  { number: '01', title: 'Track your health every day', body: 'Record water, exercise, meals and measurements from any device.' },
  { number: '02', title: 'Build better habits', body: 'Create realistic goals, check in, and let your streaks keep you accountable.' },
  { number: '03', title: 'Understand your progress', body: 'Review trends and a printable report to see what is working for you.' },
];

export default function Landing() {
  const { session, profile } = useAuth();
  const dashboardHref = profile?.role === 'admin' ? '/admin' : '/app';

  return (
    <div className="min-h-screen bg-canvas">
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" aria-label="Student Health home">
            <Logo />
          </Link>
          <nav className="flex items-center gap-2">
            <a href="#features" className="hidden rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 sm:block">
              Features
            </a>
            <a href="#how" className="hidden rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 sm:block">
              How it works
            </a>
            {session ? (
              <Link
                to={dashboardHref}
                className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                Open dashboard
              </Link>
            ) : (
              <>
                <Link to="/login" className="rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100">
                  Log in
                </Link>
                <Link
                  to="/register"
                  className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700"
                >
                  Get started
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-emerald-100/70 blur-3xl" />
          <div className="pointer-events-none absolute -left-20 bottom-0 h-64 w-64 rounded-full bg-teal-100/60 blur-3xl" />
          <div className="relative mx-auto grid max-w-6xl gap-10 px-4 pb-16 pt-14 sm:px-6 lg:grid-cols-2 lg:items-center lg:pb-24 lg:pt-20">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                <HeartPulse className="h-3.5 w-3.5" /> Student wellness, made simple
              </span>
              <h1 className="mt-5 text-4xl font-extrabold leading-tight tracking-tight text-ink sm:text-5xl">
                Your health,<br />
                <span className="text-emerald-600">one clear picture.</span>
              </h1>
              <p className="mt-5 max-w-lg text-base leading-relaxed text-slate-600">
                Student Health helps you track physical wellness, build healthy habits and understand
                your progress over time. Record what matters, join wellness challenges and see how far
                you have come.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  to="/register"
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700"
                >
                  Create your account <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/onboarding"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-700 hover:border-emerald-200 hover:text-emerald-800"
                >
                  Take the quick tour
                </Link>
              </div>
              <p className="mt-4 flex items-center gap-1.5 text-xs text-slate-500">
                <Lock className="h-3.5 w-3.5" /> Your private records stay private. Only you can see your health data.
              </p>
            </div>

            {/* Illustrative dashboard preview (static, clearly decorative) */}
            <div className="relative">
              <div className="rounded-[26px] border border-slate-200 bg-white p-5 shadow-xl shadow-emerald-900/5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-slate-500">Good morning, Alex</p>
                    <p className="text-sm font-semibold text-ink">Today’s wellness</p>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">On track</span>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  {[
                    { label: 'Water', value: '1.6 L', bar: 'w-2/3', width: '66%' },
                    { label: 'Exercise', value: '25 min', bar: 'w-3/5', width: '60%' },
                    { label: 'Habits', value: '2 / 3', bar: 'w-2/3', width: '66%' },
                    { label: 'Health score', value: '78', bar: 'w-4/5', width: '80%' },
                  ].map((item) => (
                    <div key={item.label} className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{item.label}</p>
                      <p className="mt-1 text-lg font-bold text-ink">{item.value}</p>
                      <div className="mt-2 h-1.5 rounded-full bg-slate-200">
                        <div className="h-1.5 rounded-full bg-emerald-500" style={{ width: item.width }} />
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-4 rounded-xl border border-slate-100 p-3">
                  <div className="flex items-end justify-between gap-1.5" aria-hidden>
                    {[35, 55, 40, 70, 62, 85, 74].map((height, index) => (
                      <div key={index} className="flex-1 rounded-t-md bg-emerald-200" style={{ height: `${height * 0.6}px` }} />
                    ))}
                  </div>
                  <p className="mt-2 text-[11px] text-slate-500">Weekly wellness trend</p>
                </div>
              </div>
              <div className="absolute -bottom-4 -left-4 hidden rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-lg sm:block">
                <p className="text-[11px] font-medium text-slate-500">Current streak</p>
                <p className="text-lg font-bold text-emerald-700">6 days</p>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="border-y border-slate-200/70 bg-white/70 py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-widest text-emerald-700">What you can do</p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight">A complete wellness toolkit for students</h2>
              <p className="mt-3 text-slate-600">
                Everything is connected to your own records, so your charts, goals and reports always reflect
                the activity you actually logged.
              </p>
            </div>
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feature) => (
                <div key={feature.title} className="rounded-[18px] border border-slate-200/80 bg-white p-5 shadow-sm transition hover:border-emerald-200 hover:shadow-md">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-700">{feature.icon}</span>
                  <h3 className="mt-4 font-semibold">{feature.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{feature.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid gap-8 lg:grid-cols-3">
              {STEPS.map((step) => (
                <div key={step.number}>
                  <span className="text-sm font-bold text-emerald-600">{step.number}</span>
                  <h3 className="mt-2 text-xl font-semibold">{step.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{step.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Trust / CTA */}
        <section className="pb-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="overflow-hidden rounded-[24px] bg-emerald-800 px-6 py-10 text-emerald-50 sm:px-10">
              <div className="flex flex-wrap items-center justify-between gap-6">
                <div className="max-w-xl">
                  <BarChart3 className="h-7 w-7 text-emerald-300" />
                  <h2 className="mt-3 text-2xl font-bold text-white">Private by design</h2>
                  <p className="mt-2 text-sm leading-relaxed text-emerald-100">
                    Your health data is yours. Row-level security and server-side authorization mean other
                    students — and administrators — cannot read your individual health records. Challenge and
                    engagement reporting is aggregate only.
                  </p>
                </div>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-semibold text-emerald-800 hover:bg-emerald-50"
                >
                  Start tracking <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
            <p className="mx-auto mt-6 max-w-3xl text-center text-xs leading-relaxed text-slate-500">
              Student Health is a general wellness tool. It does not diagnose conditions, prescribe treatment or
              replace professional medical advice. If you have health concerns, contact your campus health service.
            </p>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200/70 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <Logo />
          <nav className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-600">
            <a href="#features" className="hover:text-emerald-700">Features</a>
            <a href="#how" className="hover:text-emerald-700">How it works</a>
            <Link to="/login" className="hover:text-emerald-700">Log in</Link>
            <Link to="/register" className="hover:text-emerald-700">Create account</Link>
            <span className="text-slate-400">Privacy &amp; security</span>
            <span className="text-slate-400">Help</span>
          </nav>
        </div>
        <div className="border-t border-slate-100 py-4 text-center text-xs text-slate-400">
          © {new Date().getFullYear()} Student Health. Built for student wellness.
        </div>
      </footer>
    </div>
  );
}

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Activity, ArrowRight, BarChart3, Target } from 'lucide-react';
import { Logo } from '@/components/ui';

const SLIDES = [
  {
    icon: <Activity className="h-7 w-7" />,
    title: 'Track your health every day',
    body: 'Water, exercise, meals and weight measurements — logged in seconds and always tied to your own account.',
  },
  {
    icon: <Target className="h-7 w-7" />,
    title: 'Build better habits and achieve wellness goals',
    body: 'Create realistic goals, check in daily, and use streaks and badges to stay motivated without pressure.',
  },
  {
    icon: <BarChart3 className="h-7 w-7" />,
    title: 'Understand your progress through insights',
    body: 'Clear charts, weekly summaries and a printable health report show what is improving and where to focus next.',
  },
];

export default function Onboarding() {
  const [index, setIndex] = useState(0);
  const navigate = useNavigate();
  const slide = SLIDES[index];
  const isLast = index === SLIDES.length - 1;

  function finish(destination: string) {
    try {
      localStorage.setItem('student-health-onboarded', 'true');
    } catch {
      /* storage can be unavailable in private mode */
    }
    navigate(destination);
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <header className="flex h-16 items-center justify-between px-4 sm:px-6">
        <Link to="/" aria-label="Student Health home">
          <Logo />
        </Link>
        <button
          type="button"
          onClick={() => finish('/login')}
          className="rounded-xl px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
        >
          Skip
        </button>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 pb-10">
        <div className="w-full max-w-lg">
          <div className="flex justify-center gap-1.5" aria-hidden>
            {SLIDES.map((_, slideIndex) => (
              <span
                key={slideIndex}
                className={`h-1.5 rounded-full transition-all ${
                  slideIndex === index ? 'w-8 bg-emerald-600' : 'w-2.5 bg-slate-300'
                }`}
              />
            ))}
          </div>

          <div className="mt-6 rounded-[22px] border border-slate-200 bg-white p-8 text-center shadow-sm">
            <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
              {slide.icon}
            </span>
            <h1 className="mt-5 text-2xl font-bold">{slide.title}</h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">{slide.body}</p>

            <div className="mt-8 flex flex-col gap-2">
              {isLast ? (
                <>
                  <Link
                    to="/register"
                    onClick={() => finish('/register')}
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white hover:bg-emerald-700"
                  >
                    Create my account <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    to="/login"
                    className="inline-flex h-11 items-center justify-center rounded-xl text-sm font-semibold text-emerald-800 hover:bg-emerald-50"
                  >
                    I already have an account
                  </Link>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setIndex((current) => Math.min(current + 1, SLIDES.length - 1))}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white hover:bg-emerald-700"
                >
                  Next <ArrowRight className="h-4 w-4" />
                </button>
              )}
              {index > 0 && (
                <button
                  type="button"
                  onClick={() => setIndex((current) => Math.max(current - 1, 0))}
                  className="text-sm font-medium text-slate-500 hover:text-slate-800"
                >
                  Back
                </button>
              )}
            </div>
          </div>

          <p className="mt-4 text-center text-xs text-slate-500">
            Student Health is a general wellness tool, not a medical service.
          </p>
        </div>
      </main>
    </div>
  );
}

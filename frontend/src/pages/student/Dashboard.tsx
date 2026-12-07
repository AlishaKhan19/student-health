import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  ArrowRight,
  Award,
  CalendarCheck,
  Droplets,
  Flame,
  LineChart,
  Plus,
  Target,
  Trophy,
  Utensils,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { get, withTz } from '@/lib/api';
import { bmiTone, greeting, clampPercent, formatDate, relativeTime } from '@/lib/format';
import { useAuth } from '@/context/AuthContext';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  FullPageLoader,
  ProgressBar,
  ProgressRing,
  SectionTitle,
  StatCard,
} from '@/components/ui';
import type { DashboardData } from '@/types';

const RECENT_ICONS: Record<string, typeof Droplets> = {
  water: Droplets,
  exercise: Activity,
  nutrition: Utensils,
  weight: LineChart,
};

const DAY_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export default function Dashboard() {
  const { profile } = useAuth();
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => get<DashboardData>(withTz('/dashboard')),
  });

  if (isLoading) return <FullPageLoader label="Loading your wellness dashboard…" />;
  if (isError || !data) {
    return (
      <Card className="p-6">
        <h1 className="text-lg font-semibold">We could not load your dashboard</h1>
        <p className="mt-1 text-sm text-slate-600">
          {error instanceof Error ? error.message : 'Please refresh the page and try again.'}
        </p>
      </Card>
    );
  }

  const firstName = profile?.full_name?.split(' ')[0] ?? 'there';
  const scoreTone = data.today.score >= 70 ? 'emerald' : data.today.score >= 40 ? 'amber' : 'rose';
  const waterChart = data.weekly.map((day) => ({
    ...day,
    label: DAY_LABELS[new Date(`${day.date}T12:00:00`).getDay()],
  }));

  return (
    <div className="space-y-6">
      {/* Greeting */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-emerald-700">{formatDate(data.date, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">
            {greeting()}, {firstName}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {data.today.score >= 70
              ? 'You are having a strong day — keep the momentum going.'
              : data.today.score >= 40
                ? 'A good start. A little more movement or water will lift your score.'
                : 'Every entry counts. Log one small thing to get your day moving.'}
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/app/tracking">
            <Button variant="secondary" size="sm">
              <Plus className="h-4 w-4" /> Log activity
            </Button>
          </Link>
          <Link to="/app/goals">
            <Button size="sm">
              <Target className="h-4 w-4" /> New goal
            </Button>
          </Link>
        </div>
      </div>

      {/* Hero score + today */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-emerald-800 to-emerald-700 p-6 text-center text-emerald-50">
          <p className="text-xs font-semibold uppercase tracking-widest text-emerald-200">Today’s wellness score</p>
          <div className="relative">
            <ProgressRing
              value={data.today.score / 100}
              size={132}
              stroke={11}
              tone="emerald"
              label={<span className="text-3xl text-white">{data.today.score}</span>}
            />
          </div>
          <p className="text-xs leading-relaxed text-emerald-100">
            Hydration {data.scoreBreakdown.hydration}/35 · Movement {data.scoreBreakdown.movement}/35 · Habits{' '}
            {data.scoreBreakdown.habits}/15 · Logging {data.scoreBreakdown.logging}/15
          </p>
          <Link to="/app/analytics" className="inline-flex items-center gap-1 text-xs font-semibold text-white hover:underline">
            See your full breakdown <ArrowRight className="h-3 w-3" />
          </Link>
        </Card>

        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-2">
          <StatCard
            label="Water"
            value={`${(data.today.water.totalMl / 1000).toFixed(1)} L`}
            hint={`Goal ${(data.today.water.goalMl / 1000).toFixed(1)} L`}
            icon={<Droplets className="h-5 w-5" />}
            tone="sky"
            progress={data.today.water.progress}
          />
          <StatCard
            label="Exercise"
            value={`${data.today.exercise.minutes} min`}
            hint={`${data.today.exercise.sessions} session${data.today.exercise.sessions === 1 ? '' : 's'} · goal ${data.today.exercise.goalMinutes} min`}
            icon={<Activity className="h-5 w-5" />}
            tone="emerald"
            progress={data.today.exercise.progress}
          />
          <StatCard
            label="Meals logged"
            value={data.today.nutrition.meals}
            hint={
              data.today.nutrition.estimatedCalories > 0
                ? `~${data.today.nutrition.estimatedCalories} kcal recorded`
                : 'No calorie estimate recorded'
            }
            icon={<Utensils className="h-5 w-5" />}
            tone="amber"
          />
          <StatCard
            label="Habits checked in"
            value={`${data.today.habits.completed}/${data.today.habits.total || 0}`}
            hint={data.today.habits.total === 0 ? 'Create a habit goal to start a streak' : 'Based on your habit goals'}
            icon={<CalendarCheck className="h-5 w-5" />}
            tone="teal"
            progress={data.today.habits.total > 0 ? data.today.habits.completed / data.today.habits.total : 0}
          />
        </div>
      </div>

      {/* Charts */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <SectionTitle title="Hydration this week" description="Millilitres logged per day" />
          {data.weekly.every((day) => day.waterMl === 0) ? (
            <EmptyState
              icon={<Droplets className="h-5 w-5" />}
              title="No water logged yet"
              description="Log your first drink and this chart will start filling in."
              className="border-0 bg-slate-50/60"
              action={
                <Link to="/app/tracking">
                  <Button size="sm" variant="secondary">Log water</Button>
                </Link>
              }
            />
          ) : (
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={waterChart} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
                  <defs>
                    <linearGradient id="waterFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#0ea5e9" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#0ea5e9" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e8eeec" vertical={false} />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} stroke="#94a3b8" />
                  <YAxis tickLine={false} axisLine={false} fontSize={11} stroke="#94a3b8" />
                  <Tooltip
                    formatter={(value: number) => [`${value} ml`, 'Water']}
                    contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }}
                  />
                  <Area type="monotone" dataKey="waterMl" stroke="#0284c7" strokeWidth={2} fill="url(#waterFill)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="p-5">
          <SectionTitle title="Movement this week" description="Minutes of activity per day" />
          {data.weekly.every((day) => day.exerciseMinutes === 0) ? (
            <EmptyState
              icon={<Activity className="h-5 w-5" />}
              title="No exercise logged yet"
              description="A short walk counts. Log it and watch this chart grow."
              className="border-0 bg-slate-50/60"
              action={
                <Link to="/app/tracking">
                  <Button size="sm" variant="secondary">Log exercise</Button>
                </Link>
              }
            />
          ) : (
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={waterChart} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e8eeec" vertical={false} />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} stroke="#94a3b8" />
                  <YAxis tickLine={false} axisLine={false} fontSize={11} stroke="#94a3b8" />
                  <Tooltip
                    formatter={(value: number) => [`${value} min`, 'Exercise']}
                    contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }}
                  />
                  <Bar dataKey="exerciseMinutes" fill="#059669" radius={[6, 6, 0, 0]} maxBarSize={34} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      {/* BMI + goals */}
      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="p-5 lg:col-span-2">
          <SectionTitle title="Body mass index" description="A screening measure, not a diagnosis" />
          {data.bmi ? (
            <div className="space-y-4">
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-4xl font-bold text-ink">{data.bmi.value.toFixed(1)}</p>
                  <p className="mt-1 text-xs text-slate-500">kg/m² · {data.bmi.weight_kg} kg · {data.bmi.height_cm} cm</p>
                </div>
                <Badge tone={bmiTone(data.bmi.category)}>{data.bmi.category}</Badge>
              </div>
              <div className="space-y-1.5">
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>Under</span><span>Normal</span><span>Over</span><span>Obese</span>
                </div>
                <div className="h-2 w-full rounded-full bg-gradient-to-r from-sky-400 via-emerald-500 to-rose-400" />
                <p className="text-[11px] text-slate-500">
                  {data.bmi.measured_on ? `Last measured ${formatDate(data.bmi.measured_on)}` : 'Update your measurements to keep this current'}
                </p>
              </div>
              <Link to="/app/profile" className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-700 hover:underline">
                Update measurements <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ) : (
            <EmptyState
              icon={<LineChart className="h-5 w-5" />}
              title="No measurements yet"
              description="Add your height and weight once to see your BMI."
              className="border-0 bg-slate-50/60"
              action={
                <Link to="/app/profile">
                  <Button size="sm" variant="secondary">Add measurements</Button>
                </Link>
              }
            />
          )}
        </Card>

        <Card className="p-5 lg:col-span-3">
          <SectionTitle
            title="Active goals"
            description={`${data.goals.length} ${data.goals.length === 1 ? 'goal' : 'goals'} in progress`}
            action={
              <Link to="/app/goals" className="text-sm font-semibold text-emerald-700 hover:underline">
                Manage
              </Link>
            }
          />
          {data.goals.length === 0 ? (
            <EmptyState
              icon={<Target className="h-5 w-5" />}
              title="No active goals"
              description="Goals turn vague intentions into something you can check off."
              className="border-0 bg-slate-50/60"
              action={
                <Link to="/app/goals">
                  <Button size="sm" variant="secondary">Create a goal</Button>
                </Link>
              }
            />
          ) : (
            <ul className="space-y-3.5">
              {data.goals.slice(0, 4).map((goal) => (
                <li key={goal.id}>
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="truncate font-medium text-slate-800">{goal.title}</span>
                    <span className="shrink-0 text-xs text-slate-500">
                      {Math.round(goal.currentValue)} / {Math.round(goal.targetValue)} {goal.unit}
                    </span>
                  </div>
                  <ProgressBar
                    value={goal.progress}
                    tone={goal.metToday ? 'emerald' : 'teal'}
                    className="mt-1.5"
                    label={`${goal.title} progress`}
                  />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Recent activity + challenges */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <SectionTitle title="Recent activity" description="Your latest recorded entries" />
          {data.recent.length === 0 ? (
            <EmptyState
              icon={<Flame className="h-5 w-5" />}
              title="Nothing recorded yet"
              description="Your recent water, exercise, meals and measurements will appear here."
              className="border-0 bg-slate-50/60"
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.recent.map((item, index) => {
                const Icon = RECENT_ICONS[item.type] ?? Activity;
                return (
                  <li key={`${item.at}-${index}`} className="flex items-center gap-3 py-2.5">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-600">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-800">{item.label}</p>
                      <p className="truncate text-xs text-slate-500">{item.detail}</p>
                    </div>
                    <span className="shrink-0 text-xs text-slate-400">{relativeTime(item.at)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex items-center gap-2">
              <Trophy className="h-5 w-5 text-amber-500" />
              <h2 className="text-sm font-semibold">Challenges</h2>
            </div>
            <p className="mt-2 text-3xl font-bold text-ink">{data.activeChallenges}</p>
            <p className="text-xs text-slate-500">active challenge{data.activeChallenges === 1 ? '' : 's'}</p>
            <Link to="/app/challenges" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-emerald-700 hover:underline">
              Browse challenges <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2">
              <Award className="h-5 w-5 text-emerald-600" />
              <h2 className="text-sm font-semibold">Achievements</h2>
            </div>
            <p className="mt-2 text-sm text-slate-600">
              Earned badges reflect real milestones from your logged activity.
            </p>
            <Link to="/app/achievements" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-emerald-700 hover:underline">
              View badges <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Card>

          {data.unreadNotifications > 0 && (
            <Link to="/app/notifications" className="block rounded-[18px] border border-emerald-200 bg-emerald-50 p-5 transition hover:border-emerald-300">
              <p className="text-sm font-semibold text-emerald-900">
                {data.unreadNotifications} unread notification{data.unreadNotifications === 1 ? '' : 's'}
              </p>
              <p className="mt-1 text-xs text-emerald-800">Reminders and announcements are waiting for you.</p>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  Droplets,
  Info,
  LineChart as LineChartIcon,
  Scale,
  Target,
  Utensils,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { get, withTz } from '@/lib/api';
import { bmiTone, formatDate } from '@/lib/format';
import {
  Alert,
  Badge,
  Card,
  FullPageLoader,
  PageHeader,
  SectionTitle,
  StatCard,
  Tabs,
} from '@/components/ui';
import type { AnalyticsData } from '@/types';

type Range = '7' | '30' | '90';

export default function Analytics() {
  const [days, setDays] = useState<Range>('7');
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['analytics', days],
    queryFn: () => get<AnalyticsData>(withTz(`/analytics?days=${days}`)),
  });

  if (isLoading) return <FullPageLoader label="Building your analytics…" />;
  if (isError || !data) {
    return (
      <Alert tone="error" title="Analytics could not load">
        {error instanceof Error ? error.message : 'Please try again.'}
      </Alert>
    );
  }

  const chart = data.series.map((row) => ({
    ...row,
    label: formatDate(row.date, { day: 'numeric', month: 'short' }),
  }));
  const weightSeries = data.series.filter((row) => row.weightKg !== null);
  const summary = data.summaries;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics & insights"
        description="Charts and summaries are built only from the records you logged. Nothing is estimated for you."
        actions={
          <div className="w-full sm:w-auto">
            <Tabs
              value={days}
              onChange={setDays}
              tabs={[
                { value: '7', label: '7 days' },
                { value: '30', label: '30 days' },
                { value: '90', label: '90 days' },
              ]}
            />
          </div>
        }
      />

      {data.empty ? (
        <Alert tone="info" title="No data in this period">
          You have not logged any health activity between {formatDate(data.range.from)} and{' '}
          {formatDate(data.range.to)}. Start logging on the Daily Tracking screen to unlock insights.
        </Alert>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Water"
              value={`${(summary.waterTotalMl / 1000).toFixed(1)} L`}
              hint={`${summary.waterDailyAvgMl} ml/day · target met ${summary.waterDaysMet}×`}
              icon={<Droplets className="h-5 w-5" />}
              tone="sky"
            />
            <StatCard
              label="Exercise"
              value={`${summary.exerciseTotalMinutes} min`}
              hint={`${summary.exerciseActiveDays} active day${summary.exerciseActiveDays === 1 ? '' : 's'}`}
              icon={<Activity className="h-5 w-5" />}
              tone="emerald"
            />
            <StatCard
              label="Tracking days"
              value={`${summary.trackingDays}/${data.range.days}`}
              hint={`${summary.mealsLogged} meal${summary.mealsLogged === 1 ? '' : 's'} logged`}
              icon={<Target className="h-5 w-5" />}
              tone="teal"
            />
            <StatCard
              label="Goals achieved"
              value={summary.goalAchievementRate === null ? '—' : `${summary.goalAchievementRate}%`}
              hint={`${summary.completedGoals} of ${summary.totalGoals} goals complete`}
              icon={<Target className="h-5 w-5" />}
              tone="amber"
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="p-5">
              <SectionTitle title="Hydration" description="Daily millilitres logged" />
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chart} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="analyticsWater" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#0ea5e9" stopOpacity={0.35} />
                        <stop offset="100%" stopColor="#0ea5e9" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e8eeec" vertical={false} />
                    <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={10} stroke="#94a3b8" interval="preserveStartEnd" />
                    <YAxis tickLine={false} axisLine={false} fontSize={10} stroke="#94a3b8" />
                    <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} />
                    <Area type="monotone" dataKey="waterMl" name="Water (ml)" stroke="#0284c7" strokeWidth={2} fill="url(#analyticsWater)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="p-5">
              <SectionTitle title="Movement" description="Daily minutes of exercise" />
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chart} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e8eeec" vertical={false} />
                    <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={10} stroke="#94a3b8" interval="preserveStartEnd" />
                    <YAxis tickLine={false} axisLine={false} fontSize={10} stroke="#94a3b8" />
                    <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} />
                    <Bar dataKey="exerciseMinutes" name="Exercise (min)" fill="#059669" radius={[5, 5, 0, 0]} maxBarSize={22} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="p-5">
              <SectionTitle title="Habit check-ins" description="Number of check-ins per day" />
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chart} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e8eeec" vertical={false} />
                    <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={10} stroke="#94a3b8" interval="preserveStartEnd" />
                    <YAxis tickLine={false} axisLine={false} fontSize={10} stroke="#94a3b8" allowDecimals={false} />
                    <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} />
                    <Bar dataKey="habits" name="Check-ins" fill="#0d9488" radius={[5, 5, 0, 0]} maxBarSize={22} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="p-5">
              <SectionTitle
                title="Weight & BMI"
                description={summary.weightChangeKg !== null ? `${summary.weightChangeKg > 0 ? '+' : ''}${summary.weightChangeKg} kg across the period` : 'Record measurements to see a trend'}
              />
              {weightSeries.length >= 2 ? (
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={weightSeries.map((row) => ({ ...row, label: formatDate(row.date, { day: 'numeric', month: 'short' }) }))} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e8eeec" vertical={false} />
                      <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={10} stroke="#94a3b8" />
                      <YAxis tickLine={false} axisLine={false} fontSize={10} stroke="#94a3b8" domain={['auto', 'auto']} />
                      <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} />
                      <Line type="monotone" dataKey="weightKg" name="Weight (kg)" stroke="#059669" strokeWidth={2.5} dot={{ r: 3 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="flex h-56 flex-col items-center justify-center gap-2 rounded-xl bg-slate-50 text-center text-sm text-slate-500">
                  <Scale className="h-6 w-6 text-slate-400" />
                  <p>Record at least two measurements in this period to see a weight line.</p>
                </div>
              )}
              {summary.latestBmi !== null && (
                <div className="mt-3 flex items-center gap-2 text-sm text-slate-600">
                  <LineChartIcon className="h-4 w-4 text-slate-400" />
                  Latest BMI {summary.latestBmi.toFixed(1)}{' '}
                  {summary.latestBmiCategory && <Badge tone={bmiTone(summary.latestBmiCategory)}>{summary.latestBmiCategory}</Badge>}
                  {summary.latestWeightKg !== null && <span className="text-xs text-slate-500">· {summary.latestWeightKg} kg</span>}
                </div>
              )}
            </Card>
          </div>

          <Card className="p-5">
            <SectionTitle title="What the numbers say" description="Plain-language observations generated from your records" />
            {data.insights.length === 0 ? (
              <div className="rounded-xl bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">
                Keep logging — observations appear once there is enough data.
              </div>
            ) : (
              <ul className="space-y-2">
                {data.insights.map((insight) => (
                  <li key={insight} className="flex items-start gap-2.5 rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    {insight}
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-4 text-xs leading-relaxed text-slate-500">
              These are descriptive observations about your logged data, not medical assessments. Speak to a health
              professional for advice about your individual health.
            </p>
          </Card>
        </>
      )}

      {summary.habitCompletionRate !== null && (
        <Card className="p-5">
          <SectionTitle title="Habit completion" description="Share of possible habit check-ins completed in this period" />
          <div className="flex items-center gap-4">
            <p className="text-3xl font-bold text-ink">{summary.habitCompletionRate}%</p>
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-teal-500" style={{ width: `${summary.habitCompletionRate}%` }} />
            </div>
          </div>
          <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
            <Utensils className="h-3.5 w-3.5" /> {summary.mealsLogged} meals logged · {summary.habitCheckins} habit check-ins
          </p>
        </Card>
      )}
    </div>
  );
}

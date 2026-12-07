import { useQuery } from '@tanstack/react-query';
import { Droplets, FileText, Printer, ShieldAlert } from 'lucide-react';
import { get, withTz } from '@/lib/api';
import { bmiTone, formatDate, todaysLongDate } from '@/lib/format';
import { useAuth } from '@/context/AuthContext';
import {
  Alert,
  Badge,
  Button,
  Card,
  FullPageLoader,
  PageHeader,
  SectionTitle,
  StatCard,
} from '@/components/ui';
import type { AnalyticsData, Goal } from '@/types';

export default function Report() {
  const { profile } = useAuth();
  const { data, isLoading, isError } = useQuery({
    queryKey: ['analytics', '30'],
    queryFn: () => get<AnalyticsData>(withTz('/analytics?days=30')),
  });
  const goalsQuery = useQuery({
    queryKey: ['goals'],
    queryFn: () => get<{ goals: Goal[] }>(withTz('/goals')),
  });

  if (isLoading) return <FullPageLoader label="Preparing your report…" />;
  if (isError || !data) {
    return (
      <Alert tone="error" title="Report could not load">
        Please refresh the page and try again.
      </Alert>
    );
  }

  const summary = data.summaries;
  const goals = goalsQuery.data?.goals ?? [];

  return (
    <div className="space-y-6">
      <div className="no-print">
        <PageHeader
          title="Health report"
          description="A printable summary of the last 30 days. Use your browser's print dialog to save it as a PDF."
          actions={
            <Button onClick={() => window.print()}>
              <Printer className="h-4 w-4" /> Print / save as PDF
            </Button>
          }
        />
        <Alert tone="info" title="What this report is" className="mb-6">
          This is a personal wellness summary built from the records you entered. It is not a clinical report and
          should not be used for diagnosis or treatment decisions. Share it with a health professional only if you
          choose to.
        </Alert>
      </div>

      <Card className="print-full p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-emerald-700">
              <FileText className="h-4 w-4" /> Student Health report
            </p>
            <h1 className="mt-1 text-2xl font-bold text-ink">{profile?.full_name}</h1>
            <p className="text-sm text-slate-500">
              {profile?.student_id} · {profile?.university_email}
            </p>
          </div>
          <div className="text-right text-xs text-slate-500">
            <p>Generated {todaysLongDate()}</p>
            <p>
              Period {formatDate(data.range.from)} – {formatDate(data.range.to)}
            </p>
            <p>{data.range.days} days</p>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Water total"
            value={`${(summary.waterTotalMl / 1000).toFixed(1)} L`}
            hint={`${summary.waterDailyAvgMl} ml/day · ${summary.waterDaysMet} days at target`}
            icon={<Droplets className="h-5 w-5" />}
            tone="sky"
          />
          <StatCard
            label="Exercise"
            value={`${summary.exerciseTotalMinutes} min`}
            hint={`${summary.exerciseActiveDays} active days`}
            icon={<Droplets className="h-5 w-5" />}
            tone="emerald"
          />
          <StatCard
            label="Meals logged"
            value={summary.mealsLogged}
            hint={`${summary.habitCheckins} habit check-ins`}
            tone="amber"
          />
          <StatCard
            label="Tracking consistency"
            value={`${Math.round((summary.trackingDays / data.range.days) * 100)}%`}
            hint={`${summary.trackingDays} of ${data.range.days} days`}
            tone="teal"
          />
        </div>

        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          <div>
            <h2 className="text-sm font-semibold text-ink">Body measurements</h2>
            {summary.latestWeightKg !== null ? (
              <dl className="mt-2 space-y-1.5 text-sm">
                <div className="flex justify-between border-b border-slate-100 py-1">
                  <dt className="text-slate-500">Latest weight</dt>
                  <dd className="font-medium text-slate-800">{summary.latestWeightKg} kg</dd>
                </div>
                <div className="flex justify-between border-b border-slate-100 py-1">
                  <dt className="text-slate-500">Weight change</dt>
                  <dd className="font-medium text-slate-800">
                    {summary.weightChangeKg === null ? '—' : `${summary.weightChangeKg > 0 ? '+' : ''}${summary.weightChangeKg} kg`}
                  </dd>
                </div>
                <div className="flex items-center justify-between border-b border-slate-100 py-1">
                  <dt className="text-slate-500">Latest BMI</dt>
                  <dd className="font-medium text-slate-800">
                    {summary.latestBmi !== null ? (
                      <span className="inline-flex items-center gap-1.5">
                        {summary.latestBmi.toFixed(1)}
                        {summary.latestBmiCategory && <Badge tone={bmiTone(summary.latestBmiCategory)}>{summary.latestBmiCategory}</Badge>}
                      </span>
                    ) : '—'}
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="mt-2 text-sm text-slate-500">No measurements were recorded in this period.</p>
            )}
            <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
              BMI is a screening measure only. It does not reflect body composition or individual health status.
            </p>
          </div>

          <div>
            <h2 className="text-sm font-semibold text-ink">Goals</h2>
            {goals.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">No goals are tracked yet.</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {goals.slice(0, 6).map((goal) => (
                  <li key={goal.id} className="text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-slate-700">{goal.title}</span>
                      <span className="shrink-0 text-xs text-slate-500">
                        {Math.round(goal.progress * 100)}% · {goal.status}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.round(goal.progress * 100)}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="mt-6">
          <h2 className="text-sm font-semibold text-ink">Observations from your records</h2>
          {data.insights.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">Not enough data to describe trends in this period.</p>
          ) : (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
              {data.insights.map((insight) => (
                <li key={insight}>{insight}</li>
              ))}
            </ul>
          )}
        </div>

        <div className="mt-8 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900">
          <p className="flex items-center gap-1.5 font-semibold">
            <ShieldAlert className="h-4 w-4" /> Important limitations
          </p>
          <p className="mt-1.5">
            This report summarises self-reported entries and may be incomplete. It is a general wellness record, not a
            medical document. It does not diagnose, treat or predict any condition. If you have concerns about your
            health, contact your campus health service or a qualified clinician.
          </p>
        </div>
      </Card>

      <div className="no-print">
        <SectionTitle title="Need support?" description="Wellness tracking works best alongside real human support." />
        <Card className="p-5 text-sm text-slate-600">
          <p>
            If you are struggling with your health or wellbeing, please reach out to your university health centre,
            student support service or a trusted professional. In an emergency, contact your local emergency number.
          </p>
        </Card>
      </div>
    </div>
  );
}

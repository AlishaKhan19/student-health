import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, Droplets, FileText, Printer, Target, Trophy, Users } from 'lucide-react';
import {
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
import { formatDate, todaysLongDate } from '@/lib/format';
import {
  Alert,
  Button,
  Card,
  FullPageLoader,
  PageHeader,
  SectionTitle,
  StatCard,
  Tabs,
} from '@/components/ui';
import type { AdminOverview, AdminReport } from '@/types';

type Range = '7' | '30' | '90';

interface ReportResponse {
  report: AdminReport;
  overview: AdminOverview;
  range: { from: string; to: string; days: number };
}

export default function AdminReports() {
  const [days, setDays] = useState<Range>('30');
  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-reports', days],
    queryFn: () => get<ReportResponse>(withTz(`/admin/reports?days=${days}`)),
  });

  if (isLoading) return <FullPageLoader label="Building the report…" />;
  if (isError || !data) {
    return <Alert tone="error" title="Report could not load">Please try again.</Alert>;
  }

  const { report, overview } = data;
  const daily = (report.dailyActiveUsers ?? []).map((row) => ({
    day: formatDate(String(row.date), { day: 'numeric', month: 'short' }),
    count: row.count,
  }));

  return (
    <div className="space-y-6">
      <div className="no-print">
        <PageHeader
          title="Reports"
          description="Aggregate engagement reporting for the administration team. No individual health records are included."
          actions={
            <>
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
              <Button variant="secondary" onClick={() => window.print()}>
                <Printer className="h-4 w-4" /> Print
              </Button>
            </>
          }
        />
      </div>

      <Card className="print-full p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-emerald-700">
              <FileText className="h-4 w-4" /> Student Health engagement report
            </p>
            <h1 className="mt-1 text-2xl font-bold text-ink">Platform activity summary</h1>
            <p className="text-sm text-slate-500">
              {formatDate(report.from)} – {formatDate(report.to)} · {data.range.days} days
            </p>
          </div>
          <p className="text-right text-xs text-slate-500">Generated {todaysLongDate()}</p>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Active users" value={report.activeUsers} hint="Logged activity in the period" icon={<Users className="h-5 w-5" />} tone="emerald" />
          <StatCard label="Water logged" value={`${(report.waterMl / 1000).toFixed(1)} L`} hint={`${report.waterEntries} entries`} icon={<Droplets className="h-5 w-5" />} tone="sky" />
          <StatCard label="Exercise" value={`${report.exerciseMinutes} min`} hint={`${report.exerciseEntries} sessions`} icon={<BarChart3 className="h-5 w-5" />} tone="teal" />
          <StatCard label="Meals" value={report.mealEntries} hint="Nutrition entries" tone="amber" />
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <StatCard label="Challenge joins" value={report.challengeJoins} hint="In the period" icon={<Trophy className="h-5 w-5" />} tone="amber" />
          <StatCard label="Challenge completions" value={report.challengeCompletions} hint="In the period" icon={<Trophy className="h-5 w-5" />} tone="emerald" />
          <StatCard label="Goals completed" value={report.goalsCompleted} hint="Marked complete in the period" icon={<Target className="h-5 w-5" />} tone="teal" />
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div>
            <h2 className="text-sm font-semibold text-ink">Daily active users</h2>
            <p className="text-xs text-slate-500">Distinct students with at least one water entry that day</p>
            {daily.length === 0 ? (
              <div className="mt-2 flex h-48 items-center justify-center rounded-xl bg-slate-50 text-sm text-slate-500">
                No activity in this period.
              </div>
            ) : (
              <div className="mt-2 h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={daily} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e8eeec" vertical={false} />
                    <XAxis dataKey="day" tickLine={false} axisLine={false} fontSize={10} stroke="#94a3b8" />
                    <YAxis tickLine={false} axisLine={false} fontSize={10} stroke="#94a3b8" allowDecimals={false} />
                    <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} />
                    <Line type="monotone" dataKey="count" name="Active users" stroke="#059669" strokeWidth={2.5} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div>
            <h2 className="text-sm font-semibold text-ink">Platform totals</h2>
            <p className="text-xs text-slate-500">Current snapshot across all time</p>
            <div className="mt-2 h-48">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={[
                    { label: 'Students', value: overview.totalStudents },
                    { label: 'Challenges', value: overview.totalChallenges },
                    { label: 'Goals', value: overview.goalsTotal },
                    { label: 'Goals done', value: overview.goalsCompleted },
                  ]}
                  margin={{ top: 8, right: 8, left: -24, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e8eeec" vertical={false} />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={10} stroke="#94a3b8" />
                  <YAxis tickLine={false} axisLine={false} fontSize={10} stroke="#94a3b8" allowDecimals={false} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} />
                  <Bar dataKey="value" fill="#0d9488" radius={[5, 5, 0, 0]} maxBarSize={30} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-600">
          <p className="font-semibold text-slate-700">Reporting note</p>
          <p className="mt-1">
            These figures are aggregated across the platform. Administrators cannot view individual student health
            records, and this report never identifies a student. Metrics reflect what students chose to log and may be
            incomplete.
          </p>
        </div>
      </Card>

      <div className="no-print">
        <SectionTitle title="Need a different window?" description="Choose 7, 30 or 90 days at the top of the page." />
        <Card className="p-5 text-sm text-slate-600">
          Reports are generated on demand from current data — nothing is pre-computed. If you need long-term retention
          analysis beyond 90 days, query your Supabase project directly with the service role.
        </Card>
      </div>
    </div>
  );
}

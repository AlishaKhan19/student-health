import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  Droplets,
  Target,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Link } from 'react-router-dom';
import { get } from '@/lib/api';
import { formatDate } from '@/lib/format';
import {
  Badge,
  Card,
  EmptyState,
  FullPageLoader,
  PageHeader,
  SectionTitle,
  StatCard,
} from '@/components/ui';
import type { AdminOverview } from '@/types';

export default function AdminDashboard() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-overview'],
    queryFn: () => get<AdminOverview>('/admin/overview'),
  });

  if (isLoading) return <FullPageLoader label="Loading administration dashboard…" />;
  if (isError || !data) {
    return <EmptyState title="Could not load statistics" description="Check that the aggregate SQL functions have been installed." />;
  }

  const registrations = data.registrations.map((row) => ({
    day: formatDate(String(row.day), { day: 'numeric', month: 'short' }),
    count: row.count,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Administration"
        description="Aggregate engagement across the platform. Individual health records are never shown here."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Students"
          value={data.totalStudents}
          hint={`${data.activeStudents} active in the last 30 days`}
          icon={<Users className="h-5 w-5" />}
          tone="emerald"
        />
        <StatCard
          label="Monthly logs"
          value={data.monthlyLogs}
          hint="Water, exercise and meals combined"
          icon={<Activity className="h-5 w-5" />}
          tone="teal"
        />
        <StatCard
          label="Challenge participants"
          value={data.challengeParticipants}
          hint={`${data.publishedChallenges} of ${data.totalChallenges} challenges published`}
          icon={<Trophy className="h-5 w-5" />}
          tone="amber"
        />
        <StatCard
          label="Goals completed"
          value={`${data.goalsCompleted}/${data.goalsTotal}`}
          hint={data.goalsTotal > 0 ? `${Math.round((data.goalsCompleted / data.goalsTotal) * 100)}% completion` : 'No goals yet'}
          icon={<Target className="h-5 w-5" />}
          tone="sky"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="p-5 lg:col-span-3">
          <SectionTitle title="New student registrations" description="Last 30 days" />
          {registrations.length === 0 ? (
            <div className="flex h-56 items-center justify-center rounded-xl bg-slate-50 text-sm text-slate-500">
              No registrations in the last 30 days.
            </div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={registrations} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e8eeec" vertical={false} />
                  <XAxis dataKey="day" tickLine={false} axisLine={false} fontSize={10} stroke="#94a3b8" />
                  <YAxis tickLine={false} axisLine={false} fontSize={10} stroke="#94a3b8" allowDecimals={false} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} />
                  <Bar dataKey="count" name="Registrations" fill="#059669" radius={[5, 5, 0, 0]} maxBarSize={26} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="p-5 lg:col-span-2">
          <SectionTitle title="Recorded totals" description="Platform-wide, last 30 days" />
          <ul className="space-y-3">
            <li className="flex items-center justify-between rounded-xl bg-sky-50 px-3.5 py-3">
              <span className="flex items-center gap-2 text-sm text-sky-900"><Droplets className="h-4 w-4" /> Water logged</span>
              <span className="font-bold text-sky-900">{(data.waterTotalMl / 1000).toFixed(1)} L</span>
            </li>
            <li className="flex items-center justify-between rounded-xl bg-emerald-50 px-3.5 py-3">
              <span className="flex items-center gap-2 text-sm text-emerald-900"><Activity className="h-4 w-4" /> Exercise</span>
              <span className="font-bold text-emerald-900">{data.exerciseMinutes} min</span>
            </li>
            <li className="flex items-center justify-between rounded-xl bg-amber-50 px-3.5 py-3">
              <span className="flex items-center gap-2 text-sm text-amber-900"><Trophy className="h-4 w-4" /> Challenges published</span>
              <span className="font-bold text-amber-900">{data.publishedChallenges}</span>
            </li>
          </ul>
          <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
            These are totals across all records. No individual student health data is exposed to administrators.
          </p>
        </Card>
      </div>

      <Card className="p-5">
        <SectionTitle
          title="Challenge engagement"
          description="Participation and completion counts per challenge"
          action={<Link to="/admin/challenges" className="text-sm font-semibold text-emerald-700 hover:underline">Manage challenges</Link>}
        />
        {data.challenges.length === 0 ? (
          <EmptyState
            icon={<Trophy className="h-5 w-5" />}
            title="No challenges yet"
            description="Create your first challenge to start tracking engagement."
            className="border-0 bg-slate-50/60"
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-slate-500">
                  <th className="py-2 pr-4 font-semibold">Challenge</th>
                  <th className="py-2 pr-4 font-semibold">Status</th>
                  <th className="py-2 pr-4 font-semibold">Participants</th>
                  <th className="py-2 font-semibold">Completed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {data.challenges.map((challenge) => (
                  <tr key={challenge.id}>
                    <td className="py-2.5 pr-4 font-medium text-slate-800">{challenge.title}</td>
                    <td className="py-2.5 pr-4">
                      <Badge tone={challenge.status === 'published' ? 'emerald' : challenge.status === 'draft' ? 'amber' : 'slate'}>
                        {challenge.status}
                      </Badge>
                    </td>
                    <td className="py-2.5 pr-4 text-slate-600">{challenge.participants}</td>
                    <td className="py-2.5 text-slate-600">
                      {challenge.completions}
                      {challenge.participants > 0 && (
                        <span className="ml-1 text-xs text-slate-400">
                          ({Math.round((challenge.completions / challenge.participants) * 100)}%)
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-500">
        <UserPlus className="h-4 w-4 text-slate-400" />
        New accounts appear here after they verify their email. Suspended accounts can be reviewed on the Students page.
      </div>
    </div>
  );
}

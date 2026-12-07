import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarDays,
  CheckCircle2,
  Flame,
  LogOut,
  RefreshCw,
  Trophy,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { del, get, post, withTz } from '@/lib/api';
import { displayMetric, formatDate } from '@/lib/format';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  FullPageLoader,
  PageHeader,
  ProgressBar,
  Tabs,
} from '@/components/ui';
import type { Challenge } from '@/types';

type View = 'all' | 'mine';

function challengeRule(challenge: Challenge): string {
  if (challenge.metric === 'habit') return 'Check in a habit at least once on the day.';
  if (challenge.metric === 'logging') return 'Log any health activity on the day.';
  if (challenge.metric === 'water') return `Drink at least ${challenge.threshold_value ?? 0} ml of water on the day.`;
  return `Exercise at least ${challenge.threshold_value ?? 0} minutes on the day.`;
}

function statusTone(status: string | undefined): 'emerald' | 'amber' | 'slate' | 'rose' | 'teal' {
  if (status === 'Active') return 'emerald';
  if (status === 'Upcoming') return 'amber';
  if (status === 'Ended') return 'rose';
  return 'slate';
}

export default function Challenges() {
  const [view, setView] = useState<View>('all');
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['challenges'],
    queryFn: () => get<{ challenges: Challenge[]; today: string }>(withTz('/challenges')),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['challenges'] });
    queryClient.invalidateQueries({ queryKey: ['achievements'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const join = useMutation({
    mutationFn: (id: string) => post(withTz(`/challenges/${id}/join`), {}),
    onSuccess: () => {
      refresh();
      toast.success('You joined the challenge. Log your activity daily to make progress.');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const sync = useMutation({
    mutationFn: (id: string) => post<{ completed: boolean }>(withTz(`/challenges/${id}/progress`), {}),
    onSuccess: (result) => {
      refresh();
      toast.success(result.completed ? 'Challenge completed!' : 'Progress refreshed.');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const leave = useMutation({
    mutationFn: (id: string) => del(`/challenges/${id}/leave`),
    onSuccess: () => {
      refresh();
      toast.success('You left the challenge.');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  if (isLoading) return <FullPageLoader label="Loading challenges…" />;

  const challenges = data?.challenges ?? [];
  const shown = view === 'mine' ? challenges.filter((challenge) => challenge.joined) : challenges;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Wellness challenges"
        description="Challenges are published by your university. Progress is calculated from your real logged activity."
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="w-full sm:w-64">
          <Tabs
            value={view}
            onChange={setView}
            tabs={[
              { value: 'all', label: 'All challenges' },
              { value: 'mine', label: 'My challenges' },
            ]}
          />
        </div>
        <Badge tone="slate"><Trophy className="h-3.5 w-3.5" /> {challenges.length} published</Badge>
      </div>

      {challenges.length === 0 ? (
        <EmptyState
          icon={<Trophy className="h-6 w-6" />}
          title="No challenges published yet"
          description="Your university has not published any challenges. Check back soon — or keep building your own habits in the meantime."
        />
      ) : shown.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title="You have not joined a challenge yet"
          description="Join an active challenge to have your logged activity count towards a shared goal."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {shown.map((challenge) => {
            const progressPercent = challenge.targetDays > 0 ? challenge.progress / challenge.targetDays : 0;
            return (
              <Card key={challenge.id} className="flex flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-ink">{challenge.title}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {displayMetric(challenge.metric)} · {challenge.duration_days} days
                    </p>
                  </div>
                  <Badge tone={challenge.completed ? 'teal' : statusTone(challenge.statusLabel)}>
                    {challenge.completed ? 'Completed' : challenge.statusLabel ?? challenge.status}
                  </Badge>
                </div>

                <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-slate-600">{challenge.description}</p>

                <div className="mt-3 space-y-1.5 text-xs text-slate-500">
                  <p className="flex items-center gap-1.5">
                    <CalendarDays className="h-3.5 w-3.5" />
                    {formatDate(challenge.start_date)} – {formatDate(challenge.end_date)}
                  </p>
                  <p className="flex items-center gap-1.5">
                    <Flame className="h-3.5 w-3.5" /> {challengeRule(challenge)}
                  </p>
                </div>

                {challenge.joined ? (
                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">
                        {challenge.progress} / {challenge.targetDays} qualifying days
                      </span>
                      <span className="text-slate-500">{Math.round(progressPercent * 100)}%</span>
                    </div>
                    <ProgressBar value={progressPercent} tone={challenge.completed ? 'emerald' : 'teal'} className="mt-1.5" label={challenge.title} />
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button size="sm" variant="secondary" onClick={() => sync.mutate(challenge.id)} loading={sync.isPending && sync.variables === challenge.id}>
                        <RefreshCw className="h-4 w-4" /> Refresh progress
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          if (window.confirm('Leave this challenge? Your progress will be removed.')) leave.mutate(challenge.id);
                        }}
                      >
                        <LogOut className="h-4 w-4" /> Leave
                      </Button>
                    </div>
                  </div>
                ) : challenge.canJoin ? (
                  <div className="mt-4">
                    <Button
                      className="w-full"
                      onClick={() => join.mutate(challenge.id)}
                      loading={join.isPending && join.variables === challenge.id}
                    >
                      <Trophy className="h-4 w-4" /> Join challenge
                    </Button>
                  </div>
                ) : (
                  <p className="mt-4 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500">
                    {challenge.statusLabel === 'Upcoming'
                      ? 'Joining opens when the challenge starts.'
                      : 'This challenge is no longer open to new participants.'}
                  </p>
                )}

                {challenge.completed && (
                  <p className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" /> You completed this challenge. Well done.
                  </p>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <Alert tone="info" title="How progress works">
        A day counts towards your total only if the activity you logged on that day meets the challenge rule. Progress
        can update when you log new activity — use “Refresh progress” to recalculate immediately. Targets stay within
        the challenge window, so a short challenge cannot be completed by extra logging outside its dates.
      </Alert>
    </div>
  );
}

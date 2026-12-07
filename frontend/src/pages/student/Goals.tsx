import { useMemo, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, CheckCircle2, Flame, Plus, Target, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { del, get, patch, post, withTz } from '@/lib/api';
import { displayMetric, formatDate, todayISO } from '@/lib/format';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  ProgressBar,
  Select,
  Skeleton,
} from '@/components/ui';
import type { Goal, GoalCheckin } from '@/types';

interface GoalsResponse {
  goals: Goal[];
  checkins: GoalCheckin[];
  today: string;
}

const METRIC_OPTIONS = [
  { value: 'water', label: 'Water (ml per day)', placeholder: '2000', unit: 'ml' },
  { value: 'exercise', label: 'Exercise (minutes per day)', placeholder: '30', unit: 'min' },
  { value: 'habit', label: 'Habit (check-ins)', placeholder: '1', unit: 'check-ins' },
  { value: 'weight', label: 'Target weight (kg)', placeholder: '70', unit: 'kg' },
] as const;

export default function Goals() {
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    metric: 'water',
    target_value: '',
    frequency: 'daily',
    deadline: '',
  });

  const { data, isLoading } = useQuery({
    queryKey: ['goals'],
    queryFn: () => get<GoalsResponse>(withTz('/goals')),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['goals'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    queryClient.invalidateQueries({ queryKey: ['analytics'] });
    queryClient.invalidateQueries({ queryKey: ['achievements'] });
  };

  const create = useMutation({
    mutationFn: () =>
      post<{ goal: Goal }>(withTz('/goals'), {
        title: form.title.trim(),
        metric: form.metric,
        target_value: Number(form.target_value),
        frequency: form.frequency,
        deadline: form.deadline || null,
      }),
    onSuccess: () => {
      refresh();
      setCreateOpen(false);
      setForm({ title: '', metric: 'water', target_value: '', frequency: 'daily', deadline: '' });
      toast.success('Goal created.');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const checkin = useMutation({
    mutationFn: (goal: Goal) => post<{ newBadges: unknown[] }>(withTz(`/goals/${goal.id}/checkin`), {}),
    onSuccess: (result) => {
      refresh();
      toast.success('Check-in recorded.');
      if (result.newBadges?.length) toast.success('New badge unlocked!');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const update = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'completed' | 'archived' | 'active' }) =>
      patch(withTz(`/goals/${id}`), { status }),
    onSuccess: () => {
      refresh();
      toast.success('Goal updated.');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const remove = useMutation({
    mutationFn: (id: string) => del(`/goals/${id}`),
    onSuccess: () => {
      refresh();
      toast.success('Goal deleted.');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const today = data?.today ?? todayISO();
  const checkinSet = useMemo(() => {
    const set = new Set<string>();
    for (const row of data?.checkins ?? []) set.add(`${row.goal_id}:${row.completed_on}`);
    return set;
  }, [data?.checkins]);

  const active = (data?.goals ?? []).filter((goal) => goal.status === 'active');
  const finished = (data?.goals ?? []).filter((goal) => goal.status !== 'active');

  function submit(event: FormEvent) {
    event.preventDefault();
    if (form.title.trim().length < 3) {
      toast.error('Give the goal a short title.');
      return;
    }
    const target = Number(form.target_value);
    if (!target || target <= 0) {
      toast.error('Enter a target greater than zero.');
      return;
    }
    create.mutate();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Goals & habits"
        description="Set realistic targets and check in daily. Streaks are calculated from your own records."
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" /> New goal
          </Button>
        }
      />

      <Alert tone="info" title="A note on healthy goals">
        Choose targets you can sustain. Extreme water, exercise or weight targets are blocked by the app on purpose.
        If you are unsure what is right for you, speak to your campus health service.
      </Alert>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Skeleton className="h-48" />
          <Skeleton className="h-48" />
        </div>
      ) : active.length === 0 ? (
        <EmptyState
          icon={<Target className="h-6 w-6" />}
          title="No active goals yet"
          description="Start with one small, specific goal — like drinking 2 litres of water or walking 20 minutes a day."
          action={<Button onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4" /> Create your first goal</Button>}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {active.map((goal) => {
            const checkedIn = checkinSet.has(`${goal.id}:${today}`);
            return (
              <Card key={goal.id} className="flex flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-ink">{goal.title}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {displayMetric(goal.metric)} · {goal.periodLabel}
                      {goal.deadline ? ` · due ${formatDate(goal.deadline)}` : ''}
                    </p>
                  </div>
                  {goal.streak > 0 && (
                    <Badge tone="amber"><Flame className="h-3.5 w-3.5" /> {goal.streak} day{goal.streak === 1 ? '' : 's'}</Badge>
                  )}
                </div>

                <div className="mt-4">
                  <div className="flex items-baseline justify-between text-sm">
                    <span className="font-semibold text-slate-800">
                      {goal.metric === 'weight'
                        ? `${Number(goal.currentValue).toFixed(1)} kg`
                        : `${Math.round(goal.currentValue)} ${goal.unit}`}
                    </span>
                    <span className="text-xs text-slate-500">
                      target {Math.round(goal.targetValue)} {goal.unit}
                    </span>
                  </div>
                  <ProgressBar value={goal.progress} tone={goal.metToday ? 'emerald' : 'teal'} className="mt-2" label={goal.title} />
                  <p className="mt-1 text-xs text-slate-500">
                    {Math.round(goal.progress * 100)}% of target · {goal.daysCompleted}/{goal.daysTarget} days
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  {goal.metric === 'habit' ? (
                    <Button
                      size="sm"
                      variant={checkedIn ? 'soft' : 'primary'}
                      disabled={checkedIn}
                      loading={checkin.isPending && checkin.variables?.id === goal.id}
                      onClick={() => checkin.mutate(goal)}
                    >
                      <Check className="h-4 w-4" /> {checkedIn ? 'Checked in today' : 'Check in today'}
                    </Button>
                  ) : (
                    <Badge tone={goal.metToday ? 'emerald' : 'slate'}>
                      {goal.metToday ? <><CheckCircle2 className="h-3.5 w-3.5" /> Target met</> : 'Progress is automatic'}
                    </Badge>
                  )}
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => update.mutate({ id: goal.id, status: 'completed' })}
                      title="Mark as complete"
                    >
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        if (window.confirm(`Delete "${goal.title}"?`)) remove.mutate(goal.id);
                      }}
                      title="Delete goal"
                    >
                      <Trash2 className="h-4 w-4 text-rose-500" />
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {finished.length > 0 && (
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-slate-700">Completed and archived</h2>
          <ul className="mt-3 divide-y divide-slate-100">
            {finished.map((goal) => (
              <li key={goal.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <p className="text-sm font-medium text-slate-700">{goal.title}</p>
                  <p className="text-xs text-slate-500">{displayMetric(goal.metric)} · {goal.status}</p>
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="sm" onClick={() => update.mutate({ id: goal.id, status: 'active' })}>
                    Reactivate
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => remove.mutate(goal.id)} aria-label="Delete goal">
                    <Trash2 className="h-4 w-4 text-rose-500" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create a goal"
        description="Keep it specific and achievable. You can edit or remove it at any time."
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={submit} loading={create.isPending}>Create goal</Button>
          </>
        }
      >
        <form onSubmit={submit} className="space-y-4">
          <Field label="Goal title" htmlFor="goal_title" required>
            <Input
              id="goal_title"
              placeholder="Drink enough water every day"
              value={form.title}
              onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
            />
          </Field>
          <Field label="What are you tracking?" htmlFor="goal_metric">
            <Select
              id="goal_metric"
              value={form.metric}
              onChange={(event) => setForm((current) => ({ ...current, metric: event.target.value }))}
            >
              {METRIC_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </Select>
          </Field>
          <Field
            label="Target"
            htmlFor="goal_target"
            hint={form.metric === 'habit' ? 'Number of check-ins per period' : 'Use the unit shown above'}
            required
          >
            <Input
              id="goal_target"
              type="number"
              min={0}
              step={form.metric === 'weight' ? '0.1' : '1'}
              placeholder={METRIC_OPTIONS.find((option) => option.value === form.metric)?.placeholder}
              value={form.target_value}
              onChange={(event) => setForm((current) => ({ ...current, target_value: event.target.value }))}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Frequency" htmlFor="goal_frequency">
              <Select
                id="goal_frequency"
                value={form.frequency}
                onChange={(event) => setForm((current) => ({ ...current, frequency: event.target.value }))}
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="once">One-off</option>
              </Select>
            </Field>
            <Field label="Deadline" htmlFor="goal_deadline" hint="Optional">
              <Input
                id="goal_deadline"
                type="date"
                min={todayISO()}
                value={form.deadline}
                onChange={(event) => setForm((current) => ({ ...current, deadline: event.target.value }))}
              />
            </Field>
          </div>
        </form>
      </Modal>
    </div>
  );
}

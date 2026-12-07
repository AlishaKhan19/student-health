import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, PauseCircle, Pencil, Plus, Send, Trash2, Trophy, Users } from 'lucide-react';
import { toast } from 'sonner';
import { del, get, patch, post } from '@/lib/api';
import { displayMetric, formatDate, todayISO } from '@/lib/format';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  FullPageLoader,
  Input,
  Modal,
  PageHeader,
  Select,
  Textarea,
} from '@/components/ui';
import type { Challenge } from '@/types';

const EMPTY_FORM = {
  title: '',
  description: '',
  metric: 'water',
  threshold_value: '2000',
  duration_days: '7',
  start_date: todayISO(),
  end_date: todayISO(),
  status: 'draft',
};

function addDays(date: string, days: number): string {
  const base = new Date(`${date}T12:00:00`);
  base.setDate(base.getDate() + days);
  return base.toISOString().slice(0, 10);
}

export default function AdminChallenges() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Challenge | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-challenges'],
    queryFn: () => get<{ challenges: Challenge[] }>('/admin/challenges'),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-challenges'] });
    queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
    queryClient.invalidateQueries({ queryKey: ['challenges'] });
  };

  const save = useMutation({
    mutationFn: () => {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        metric: form.metric,
        threshold_value: form.metric === 'habit' || form.metric === 'logging' ? null : Number(form.threshold_value),
        duration_days: Number(form.duration_days),
        start_date: form.start_date,
        end_date: form.end_date,
        status: form.status,
      };
      return editing
        ? patch<{ challenge: Challenge }>(`/admin/challenges/${editing.id}`, payload)
        : post<{ challenge: Challenge }>('/admin/challenges', payload);
    },
    onSuccess: () => {
      refresh();
      setOpen(false);
      setEditing(null);
      setForm(EMPTY_FORM);
      toast.success(editing ? 'Challenge updated.' : 'Challenge created.');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const publish = useMutation({
    mutationFn: (id: string) => post(`/admin/challenges/${id}/publish`),
    onSuccess: () => {
      refresh();
      toast.success('Challenge published. Students have been notified.');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const deactivate = useMutation({
    mutationFn: (id: string) => post(`/admin/challenges/${id}/deactivate`),
    onSuccess: () => {
      refresh();
      toast.success('Challenge deactivated.');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const remove = useMutation({
    mutationFn: (id: string) => del(`/admin/challenges/${id}`),
    onSuccess: () => {
      refresh();
      toast.success('Challenge deleted.');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  function openCreate() {
    setEditing(null);
    setForm({ ...EMPTY_FORM, start_date: todayISO(), end_date: addDays(todayISO(), 6) });
    setOpen(true);
  }

  function openEdit(challenge: Challenge) {
    setEditing(challenge);
    setForm({
      title: challenge.title,
      description: challenge.description,
      metric: challenge.metric,
      threshold_value: challenge.threshold_value ? String(challenge.threshold_value) : '',
      duration_days: String(challenge.duration_days),
      start_date: challenge.start_date,
      end_date: challenge.end_date,
      status: challenge.status,
    });
    setOpen(true);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (form.title.trim().length < 3) {
      toast.error('Give the challenge a title.');
      return;
    }
    if (form.description.trim().length < 10) {
      toast.error('Add a description of at least 10 characters.');
      return;
    }
    if (form.end_date < form.start_date) {
      toast.error('The end date must be on or after the start date.');
      return;
    }
    if ((form.metric === 'water' || form.metric === 'exercise') && !Number(form.threshold_value)) {
      toast.error('Set a daily threshold for this metric.');
      return;
    }
    save.mutate();
  }

  if (isLoading) return <FullPageLoader label="Loading challenges…" />;

  const challenges = data?.challenges ?? [];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Challenge management"
        description="Create wellness challenges, publish them to students and monitor aggregate participation."
        actions={<Button onClick={openCreate}><Plus className="h-4 w-4" /> New challenge</Button>}
      />

      <Alert tone="info" title="Safety limits apply">
        Water thresholds are capped at 5,000 ml/day and exercise at 300 minutes/day. These limits are enforced by the
        server and the database, not just the form.
      </Alert>

      {challenges.length === 0 ? (
        <EmptyState
          icon={<Trophy className="h-6 w-6" />}
          title="No challenges yet"
          description="Create your first challenge. You can save it as a draft, review it, then publish."
          action={<Button onClick={openCreate}><Plus className="h-4 w-4" /> Create challenge</Button>}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {challenges.map((challenge) => (
            <Card key={challenge.id} className="flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-ink">{challenge.title}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {displayMetric(challenge.metric)}
                    {challenge.threshold_value ? ` · ${challenge.threshold_value}${challenge.metric === 'water' ? ' ml' : ' min'}/day` : ''}
                    {' · '}{challenge.duration_days} days
                  </p>
                </div>
                <Badge tone={challenge.status === 'published' ? 'emerald' : challenge.status === 'draft' ? 'amber' : 'slate'}>
                  {challenge.status}
                </Badge>
              </div>
              <p className="mt-2 line-clamp-2 text-sm text-slate-600">{challenge.description}</p>
              <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
                <CalendarDays className="h-3.5 w-3.5" /> {formatDate(challenge.start_date)} – {formatDate(challenge.end_date)}
              </p>
              <div className="mt-3 flex gap-4 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" /> {challenge.participants ?? 0} participants</span>
                <span className="inline-flex items-center gap-1"><Trophy className="h-3.5 w-3.5" /> {challenge.completions ?? 0} completed</span>
              </div>
              <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                <Button size="sm" variant="secondary" onClick={() => openEdit(challenge)}>
                  <Pencil className="h-4 w-4" /> Edit
                </Button>
                {challenge.status !== 'published' ? (
                  <Button size="sm" onClick={() => publish.mutate(challenge.id)} loading={publish.isPending && publish.variables === challenge.id}>
                    <Send className="h-4 w-4" /> Publish
                  </Button>
                ) : (
                  <Button size="sm" variant="ghost" onClick={() => deactivate.mutate(challenge.id)} loading={deactivate.isPending && deactivate.variables === challenge.id}>
                    <PauseCircle className="h-4 w-4" /> Deactivate
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  className="ml-auto"
                  onClick={() => {
                    if (window.confirm(`Delete "${challenge.title}"? Participant records will also be removed.`)) remove.mutate(challenge.id);
                  }}
                >
                  <Trash2 className="h-4 w-4 text-rose-500" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? 'Edit challenge' : 'Create challenge'}
        description="Drafts are not visible to students. Publishing sends an in-app notification."
        wide
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={submit} loading={save.isPending}>{editing ? 'Save changes' : 'Create challenge'}</Button>
          </>
        }
      >
        <form onSubmit={submit} className="space-y-4">
          <Field label="Title" htmlFor="c_title" required>
            <Input
              id="c_title"
              value={form.title}
              onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
              placeholder="Seven days of hydration"
            />
          </Field>
          <Field label="Description" htmlFor="c_description" required>
            <Textarea
              id="c_description"
              rows={3}
              value={form.description}
              onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
              placeholder="Log at least 2,000 ml of water each day for a week."
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Metric" htmlFor="c_metric">
              <Select
                id="c_metric"
                value={form.metric}
                onChange={(event) => setForm((current) => ({ ...current, metric: event.target.value }))}
              >
                <option value="water">Water (ml/day)</option>
                <option value="exercise">Exercise (min/day)</option>
                <option value="habit">Habit check-in</option>
                <option value="logging">Any daily logging</option>
              </Select>
            </Field>
            <Field
              label="Daily threshold"
              htmlFor="c_threshold"
              hint={form.metric === 'habit' || form.metric === 'logging' ? 'Not required for this metric' : undefined}
            >
              <Input
                id="c_threshold"
                type="number"
                min={1}
                disabled={form.metric === 'habit' || form.metric === 'logging'}
                value={form.threshold_value}
                onChange={(event) => setForm((current) => ({ ...current, threshold_value: event.target.value }))}
              />
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Duration (days)" htmlFor="c_duration">
              <Input
                id="c_duration"
                type="number"
                min={1}
                max={90}
                value={form.duration_days}
                onChange={(event) => {
                  const days = Number(event.target.value);
                  setForm((current) => ({
                    ...current,
                    duration_days: event.target.value,
                    end_date: days >= 1 ? addDays(current.start_date, days - 1) : current.end_date,
                  }));
                }}
              />
            </Field>
            <Field label="Start date" htmlFor="c_start">
              <Input
                id="c_start"
                type="date"
                value={form.start_date}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    start_date: event.target.value,
                    end_date: addDays(event.target.value, Math.max(0, Number(current.duration_days) - 1)),
                  }))
                }
              />
            </Field>
            <Field label="End date" htmlFor="c_end">
              <Input
                id="c_end"
                type="date"
                value={form.end_date}
                onChange={(event) => setForm((current) => ({ ...current, end_date: event.target.value }))}
              />
            </Field>
          </div>
          <Field label="Status" htmlFor="c_status">
            <Select
              id="c_status"
              value={form.status}
              onChange={(event) => setForm((current) => ({ ...current, status: event.target.value }))}
            >
              <option value="draft">Draft (hidden from students)</option>
              <option value="published">Published</option>
              <option value="inactive">Inactive</option>
            </Select>
          </Field>
        </form>
      </Modal>
    </div>
  );
}

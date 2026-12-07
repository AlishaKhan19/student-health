import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  Droplets,
  Plus,
  Scale,
  Trash2,
  Utensils,
} from 'lucide-react';
import { toast } from 'sonner';
import { del, get, post, withTz } from '@/lib/api';
import { MEAL_LABELS, formatTime, localInputValue, todayISO } from '@/lib/format';
import {
  Alert,
  Badge,
  Button,
  Card,
  Field,
  Input,
  PageHeader,
  ProgressBar,
  SectionTitle,
  Select,
  Tabs,
  Textarea,
} from '@/components/ui';
import type { Measurement } from '@/types';

type TabKey = 'water' | 'exercise' | 'nutrition' | 'weight';

interface WaterLog {
  id: string;
  amount_ml: number;
  logged_at: string;
}

interface ExerciseLog {
  id: string;
  exercise_type: string;
  duration_minutes: number;
  performed_at: string;
  notes: string | null;
}

interface NutritionLog {
  id: string;
  meal_type: string;
  description: string;
  calories_estimate: number | null;
  logged_at: string;
}

const WATER_PRESETS = [250, 500, 750, 1000];

export default function Tracking() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get('tab');
  const tab: TabKey =
    requested === 'exercise' || requested === 'nutrition' || requested === 'weight' ? requested : 'water';
  const today = todayISO();
  const queryClient = useQueryClient();

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    queryClient.invalidateQueries({ queryKey: ['analytics'] });
    queryClient.invalidateQueries({ queryKey: ['goals'] });
    queryClient.invalidateQueries({ queryKey: ['achievements'] });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daily tracking"
        description="Log what you did today. Every entry feeds your dashboard, goals and insights."
      />

      <Tabs
        value={tab}
        onChange={(next) => setSearchParams(next === 'water' ? {} : { tab: next }, { replace: true })}
        tabs={[
          { value: 'water', label: 'Water', icon: <Droplets className="h-4 w-4" /> },
          { value: 'exercise', label: 'Exercise', icon: <Activity className="h-4 w-4" /> },
          { value: 'nutrition', label: 'Nutrition', icon: <Utensils className="h-4 w-4" /> },
          { value: 'weight', label: 'Weight', icon: <Scale className="h-4 w-4" /> },
        ]}
      />

      {tab === 'water' && <WaterTab today={today} onChanged={invalidate} />}
      {tab === 'exercise' && <ExerciseTab today={today} onChanged={invalidate} />}
      {tab === 'nutrition' && <NutritionTab today={today} onChanged={invalidate} />}
      {tab === 'weight' && <WeightTab onChanged={invalidate} />}
    </div>
  );
}

// ---------------------------------------------------------------- water
function WaterTab({ today, onChanged }: { today: string; onChanged: () => void }) {
  const queryClient = useQueryClient();
  const [custom, setCustom] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['tracking-water', today],
    queryFn: () => get<{ items: WaterLog[]; totalMl: number }>(withTz(`/tracking/water?from=${today}&to=${today}`)),
  });

  const add = useMutation({
    mutationFn: (amount: number) => post('/tracking/water', { amount_ml: amount }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tracking-water'] });
      onChanged();
      toast.success('Water logged.');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const remove = useMutation({
    mutationFn: (id: string) => del(`/tracking/water/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tracking-water'] });
      onChanged();
      toast.success('Entry removed.');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  function addCustom(event: FormEvent) {
    event.preventDefault();
    const amount = Number(custom);
    if (!amount || amount < 10 || amount > 5000) {
      toast.error('Enter an amount between 10 and 5,000 ml.');
      return;
    }
    add.mutate(Math.round(amount));
    setCustom('');
  }

  const total = data?.totalMl ?? 0;
  const goal = 2000;

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="p-5 lg:col-span-1">
        <SectionTitle title="Log water" description="Tap a preset or enter your own amount" />
        <div className="grid grid-cols-2 gap-2">
          {WATER_PRESETS.map((amount) => (
            <Button
              key={amount}
              variant="secondary"
              onClick={() => add.mutate(amount)}
              disabled={add.isPending}
              className="justify-start"
            >
              <Droplets className="h-4 w-4 text-sky-500" /> {amount} ml
            </Button>
          ))}
        </div>
        <form onSubmit={addCustom} className="mt-4 flex gap-2">
          <Input
            type="number"
            min={10}
            max={5000}
            placeholder="Custom ml"
            value={custom}
            onChange={(event) => setCustom(event.target.value)}
            aria-label="Custom water amount in millilitres"
          />
          <Button type="submit" loading={add.isPending} aria-label="Add custom amount">
            <Plus className="h-4 w-4" />
          </Button>
        </form>

        <div className="mt-6 rounded-2xl bg-sky-50 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-sky-700">Today</p>
          <p className="mt-1 text-3xl font-bold text-sky-900">{(total / 1000).toFixed(2)} L</p>
          <p className="text-xs text-sky-700">of a 2 L general guide</p>
          <ProgressBar value={total / goal} tone="sky" className="mt-3 bg-sky-100" />
        </div>
        <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
          Two litres is a common general guide, not a medical prescription. Individual needs vary with climate,
          activity and health. Thirst is a useful signal.
        </p>
      </Card>

      <Card className="p-5 lg:col-span-2">
        <SectionTitle title="Today’s entries" description={`${data?.items.length ?? 0} water log${(data?.items.length ?? 0) === 1 ? '' : 's'}`} />
        {isLoading ? (
          <p className="text-sm text-slate-500">Loading…</p>
        ) : !data || data.items.length === 0 ? (
          <div className="rounded-xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
            Nothing logged yet today. Add your first glass of water.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {data.items.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 py-3">
                <span className="flex items-center gap-3 text-sm">
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-sky-50 text-sky-600">
                    <Droplets className="h-4 w-4" />
                  </span>
                  <span>
                    <span className="font-semibold text-slate-800">{item.amount_ml} ml</span>
                    <span className="ml-2 text-xs text-slate-500">{formatTime(item.logged_at)}</span>
                  </span>
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => remove.mutate(item.id)}
                  aria-label={`Delete ${item.amount_ml} ml entry`}
                >
                  <Trash2 className="h-4 w-4 text-rose-500" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------- exercise
function ExerciseTab({ today, onChanged }: { today: string; onChanged: () => void }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    exercise_type: '',
    duration_minutes: '30',
    performed_at: localInputValue(),
    notes: '',
  });

  const { data, isLoading } = useQuery({
    queryKey: ['tracking-exercise', today],
    queryFn: () => get<{ items: ExerciseLog[]; totalMinutes: number }>(withTz(`/tracking/exercise?from=${today}&to=${today}`)),
  });

  const add = useMutation({
    mutationFn: () =>
      post('/tracking/exercise', {
        exercise_type: form.exercise_type.trim(),
        duration_minutes: Number(form.duration_minutes),
        performed_at: new Date(form.performed_at).toISOString(),
        notes: form.notes.trim() || null,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tracking-exercise'] });
      onChanged();
      setForm((current) => ({ ...current, exercise_type: '', notes: '', performed_at: localInputValue() }));
      toast.success('Exercise logged.');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const remove = useMutation({
    mutationFn: (id: string) => del(`/tracking/exercise/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tracking-exercise'] });
      onChanged();
      toast.success('Entry removed.');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (form.exercise_type.trim().length < 2) {
      toast.error('Describe the activity, for example "Brisk walk".');
      return;
    }
    const minutes = Number(form.duration_minutes);
    if (!minutes || minutes < 1 || minutes > 600) {
      toast.error('Enter between 1 and 600 minutes.');
      return;
    }
    add.mutate();
  }

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="p-5">
        <SectionTitle title="Log exercise" description="Anything that gets you moving counts" />
        <form onSubmit={submit} className="space-y-4">
          <Field label="Activity" htmlFor="exercise_type" required>
            <Input
              id="exercise_type"
              placeholder="Brisk walk, cycling, gym…"
              value={form.exercise_type}
              onChange={(event) => setForm((current) => ({ ...current, exercise_type: event.target.value }))}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Minutes" htmlFor="duration" required>
              <Input
                id="duration"
                type="number"
                min={1}
                max={600}
                value={form.duration_minutes}
                onChange={(event) => setForm((current) => ({ ...current, duration_minutes: event.target.value }))}
              />
            </Field>
            <Field label="When" htmlFor="performed_at">
              <Input
                id="performed_at"
                type="datetime-local"
                value={form.performed_at}
                onChange={(event) => setForm((current) => ({ ...current, performed_at: event.target.value }))}
              />
            </Field>
          </div>
          <Field label="Notes" htmlFor="notes" hint="Optional — how did it feel?">
            <Textarea
              id="notes"
              rows={2}
              value={form.notes}
              onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
            />
          </Field>
          <Button type="submit" className="w-full" loading={add.isPending}>
            <Plus className="h-4 w-4" /> Add exercise
          </Button>
        </form>
      </Card>

      <Card className="p-5 lg:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SectionTitle title="Today’s activity" description={`${data?.totalMinutes ?? 0} minutes recorded`} />
          <Badge tone="emerald"><Activity className="h-3.5 w-3.5" /> {data?.items.length ?? 0} sessions</Badge>
        </div>
        {isLoading ? (
          <p className="text-sm text-slate-500">Loading…</p>
        ) : !data || data.items.length === 0 ? (
          <div className="rounded-xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
            No exercise logged today. A 10-minute walk still counts.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {data.items.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-800">
                    {item.exercise_type} · {item.duration_minutes} min
                  </p>
                  <p className="text-xs text-slate-500">
                    {formatTime(item.performed_at)}
                    {item.notes ? ` · ${item.notes}` : ''}
                  </p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => remove.mutate(item.id)} aria-label="Delete exercise entry">
                  <Trash2 className="h-4 w-4 text-rose-500" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------- nutrition
function NutritionTab({ today, onChanged }: { today: string; onChanged: () => void }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    meal_type: 'breakfast',
    description: '',
    calories_estimate: '',
    logged_at: localInputValue(),
  });

  const { data, isLoading } = useQuery({
    queryKey: ['tracking-nutrition', today],
    queryFn: () => get<{ items: NutritionLog[] }>(withTz(`/tracking/nutrition?from=${today}&to=${today}`)),
  });

  const add = useMutation({
    mutationFn: () =>
      post('/tracking/nutrition', {
        meal_type: form.meal_type,
        description: form.description.trim(),
        calories_estimate: form.calories_estimate ? Number(form.calories_estimate) : null,
        logged_at: new Date(form.logged_at).toISOString(),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tracking-nutrition'] });
      onChanged();
      setForm((current) => ({ ...current, description: '', calories_estimate: '', logged_at: localInputValue() }));
      toast.success('Meal logged.');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const remove = useMutation({
    mutationFn: (id: string) => del(`/tracking/nutrition/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tracking-nutrition'] });
      onChanged();
      toast.success('Entry removed.');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (form.description.trim().length < 2) {
      toast.error('Describe the meal briefly.');
      return;
    }
    add.mutate();
  }

  const calorieTotal = (data?.items ?? []).reduce((sum, item) => sum + Number(item.calories_estimate ?? 0), 0);

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="p-5">
        <SectionTitle title="Log a meal" description="A short description is enough" />
        <form onSubmit={submit} className="space-y-4">
          <Field label="Meal" htmlFor="meal_type">
            <Select
              id="meal_type"
              value={form.meal_type}
              onChange={(event) => setForm((current) => ({ ...current, meal_type: event.target.value }))}
            >
              {Object.entries(MEAL_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </Select>
          </Field>
          <Field label="What did you eat?" htmlFor="description" required>
            <Textarea
              id="description"
              rows={3}
              placeholder="Oats, banana and yoghurt"
              value={form.description}
              onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Calories" htmlFor="calories" hint="Optional estimate">
              <Input
                id="calories"
                type="number"
                min={0}
                max={5000}
                placeholder="350"
                value={form.calories_estimate}
                onChange={(event) => setForm((current) => ({ ...current, calories_estimate: event.target.value }))}
              />
            </Field>
            <Field label="When" htmlFor="meal_time">
              <Input
                id="meal_time"
                type="datetime-local"
                value={form.logged_at}
                onChange={(event) => setForm((current) => ({ ...current, logged_at: event.target.value }))}
              />
            </Field>
          </div>
          <Button type="submit" className="w-full" loading={add.isPending}>
            <Plus className="h-4 w-4" /> Add meal
          </Button>
        </form>
        <Alert tone="info" className="mt-4">
          Calorie figures you enter are your own estimates. The app does not calculate nutrition values or give
          dietary prescriptions.
        </Alert>
      </Card>

      <Card className="p-5 lg:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SectionTitle title="Today’s meals" description={calorieTotal > 0 ? `~${calorieTotal} kcal in recorded estimates` : 'No calorie estimates recorded'} />
          <Badge tone="amber"><Utensils className="h-3.5 w-3.5" /> {data?.items.length ?? 0} logged</Badge>
        </div>
        {isLoading ? (
          <p className="text-sm text-slate-500">Loading…</p>
        ) : !data || data.items.length === 0 ? (
          <div className="rounded-xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
            Nothing logged today. Add a meal to keep an honest record.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {data.items.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-800">
                    {MEAL_LABELS[item.meal_type] ?? item.meal_type}
                    {item.calories_estimate ? ` · ~${item.calories_estimate} kcal` : ''}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {item.description} · {formatTime(item.logged_at)}
                  </p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => remove.mutate(item.id)} aria-label="Delete meal entry">
                  <Trash2 className="h-4 w-4 text-rose-500" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------- weight
function WeightTab({ onChanged }: { onChanged: () => void }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ height_cm: '', weight_kg: '', measured_on: todayISO() });

  const { data } = useQuery({
    queryKey: ['health-profile'],
    queryFn: () => get<{ measurements: Measurement[] }>('/profile'),
  });

  const add = useMutation({
    mutationFn: () =>
      post('/health/measurements', {
        height_cm: Number(form.height_cm),
        weight_kg: Number(form.weight_kg),
        measured_on: form.measured_on,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['health-profile'] });
      onChanged();
      toast.success('Weight recorded.');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const height = Number(form.height_cm);
    const weight = Number(form.weight_kg);
    if (!height || height < 50 || height > 260) {
      toast.error('Enter a height between 50 and 260 cm.');
      return;
    }
    if (!weight || weight < 20 || weight > 400) {
      toast.error('Enter a weight between 20 and 400 kg.');
      return;
    }
    add.mutate();
  }

  const measurements = data?.measurements ?? [];

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="p-5">
        <SectionTitle title="Record weight" description="Height is reused for your BMI calculation" />
        <form onSubmit={submit} className="space-y-4">
          <Field label="Height (cm)" htmlFor="w_height" required>
            <Input
              id="w_height"
              type="number"
              min={50}
              max={260}
              step="0.1"
              placeholder="175"
              value={form.height_cm}
              onChange={(event) => setForm((current) => ({ ...current, height_cm: event.target.value }))}
            />
          </Field>
          <Field label="Weight (kg)" htmlFor="w_weight" required>
            <Input
              id="w_weight"
              type="number"
              min={20}
              max={400}
              step="0.1"
              placeholder="70"
              value={form.weight_kg}
              onChange={(event) => setForm((current) => ({ ...current, weight_kg: event.target.value }))}
            />
          </Field>
          <Field label="Date" htmlFor="w_date">
            <Input
              id="w_date"
              type="date"
              max={todayISO()}
              value={form.measured_on}
              onChange={(event) => setForm((current) => ({ ...current, measured_on: event.target.value }))}
            />
          </Field>
          <Button type="submit" className="w-full" loading={add.isPending}>
            <Scale className="h-4 w-4" /> Save weight
          </Button>
        </form>
      </Card>

      <Card className="p-5 lg:col-span-2">
        <SectionTitle title="Recent measurements" description={`${measurements.length} recorded`} />
        {measurements.length === 0 ? (
          <div className="rounded-xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
            No measurements yet.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {measurements.slice(0, 12).map((row) => (
              <li key={row.id} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-semibold text-slate-800">{Number(row.weight_kg)} kg</p>
                  <p className="text-xs text-slate-500">{row.measured_on}</p>
                </div>
                <Badge tone="slate">BMI {Number(row.bmi).toFixed(1)}</Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

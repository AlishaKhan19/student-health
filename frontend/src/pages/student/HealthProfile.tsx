import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Camera, LineChart as LineChartIcon, Ruler, Scale, TrendingUp } from 'lucide-react';
import { toast } from 'sonner';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { get, patch, post } from '@/lib/api';
import { bmiTone, formatDate, localInputValue, todayISO } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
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
  Skeleton,
} from '@/components/ui';
import type { BmiInfo, Measurement, Preferences, Profile } from '@/types';

interface ProfileResponse {
  profile: Profile;
  measurements: Measurement[];
  preferences: Preferences | null;
  bmi: BmiInfo | null;
}

export default function HealthProfile() {
  const { profile, setProfile, session } = useAuth();
  const queryClient = useQueryClient();
  const fileInput = useRef<HTMLInputElement>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['health-profile'],
    queryFn: () => get<ProfileResponse>('/profile'),
  });

  const [details, setDetails] = useState({ full_name: '', date_of_birth: '' });
  const [measurement, setMeasurement] = useState({ height_cm: '', weight_kg: '', measured_on: todayISO() });
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!data?.profile) return;
    setDetails({
      full_name: data.profile.full_name,
      date_of_birth: data.profile.date_of_birth ?? '',
    });
    setMeasurement((current) => ({
      ...current,
      height_cm: current.height_cm || (data.profile.height_cm ? String(data.profile.height_cm) : ''),
      weight_kg: current.weight_kg || (data.measurements[0] ? String(data.measurements[0].weight_kg) : ''),
    }));
  }, [data?.profile?.id]);

  const saveDetails = useMutation({
    mutationFn: () =>
      patch<{ profile: Profile }>('/profile', {
        full_name: details.full_name.trim(),
        date_of_birth: details.date_of_birth || null,
      }),
    onSuccess: (result) => {
      setProfile(result.profile);
      queryClient.invalidateQueries({ queryKey: ['health-profile'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Profile details saved.');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const addMeasurement = useMutation({
    mutationFn: () =>
      post<{ measurement: Measurement; bmi: BmiInfo | null; newBadges: unknown[] }>('/health/measurements', {
        height_cm: Number(measurement.height_cm),
        weight_kg: Number(measurement.weight_kg),
        measured_on: measurement.measured_on || undefined,
      }),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['health-profile'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['achievements'] });
      toast.success('Measurement saved.');
      if (result.bmi) toast.message(`BMI updated to ${result.bmi.value} (${result.bmi.category}).`);
      if (result.newBadges?.length) toast.success('You earned a new badge!');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  async function handleAvatar(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !session?.user.id) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Choose an image file.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Images must be smaller than 2 MB.');
      return;
    }

    setUploading(true);
    const path = `${session.user.id}/avatar-${Date.now()}.${file.name.split('.').pop() || 'png'}`;
    const { error } = await supabase.storage.from('avatars').upload(path, file, {
      cacheControl: '3600',
      upsert: true,
    });
    if (error) {
      setUploading(false);
      toast.error(error.message);
      return;
    }

    try {
      const result = await post<{ profile: Profile }>('/profile/avatar', { path });
      setProfile(result.profile);
      queryClient.invalidateQueries({ queryKey: ['health-profile'] });
      toast.success('Profile photo updated.');
    } catch (uploadError) {
      toast.error(uploadError instanceof Error ? uploadError.message : 'Could not save the photo.');
    } finally {
      setUploading(false);
    }
  }

  function submitDetails(event: FormEvent) {
    event.preventDefault();
    if (details.full_name.trim().length < 2) {
      toast.error('Enter your full name.');
      return;
    }
    saveDetails.mutate();
  }

  function submitMeasurement(event: FormEvent) {
    event.preventDefault();
    const height = Number(measurement.height_cm);
    const weight = Number(measurement.weight_kg);
    if (!height || height < 50 || height > 260) {
      toast.error('Enter a height between 50 and 260 cm.');
      return;
    }
    if (!weight || weight < 20 || weight > 400) {
      toast.error('Enter a weight between 20 and 400 kg.');
      return;
    }
    addMeasurement.mutate();
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-4 lg:grid-cols-3">
          <Skeleton className="h-64 lg:col-span-2" />
          <Skeleton className="h-64" />
        </div>
      </div>
    );
  }

  const measurements = (data?.measurements ?? []).slice().reverse();
  const chartData = measurements.map((row) => ({
    date: formatDate(row.measured_on, { day: 'numeric', month: 'short' }),
    weight: Number(row.weight_kg),
    bmi: Number(row.bmi),
  }));
  const bmi = data?.bmi;
  const current = data?.profile ?? profile;
  const latestWeight = data?.measurements[0]?.weight_kg;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Health profile"
        description="Keep your details and measurements current so your dashboard and reports stay accurate."
      />

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Identity */}
        <Card className="p-5">
          <SectionTitle title="Your account" description="Visible only to you and the administration team" />
          <div className="flex items-center gap-4">
            <div className="relative">
              {current?.avatar_url ? (
                <img src={current.avatar_url} alt="" className="h-16 w-16 rounded-2xl object-cover" />
              ) : (
                <span className="grid h-16 w-16 place-items-center rounded-2xl bg-emerald-100 text-xl font-bold text-emerald-800">
                  {current?.full_name?.slice(0, 1).toUpperCase() ?? 'S'}
                </span>
              )}
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                disabled={uploading}
                className="absolute -bottom-1 -right-1 grid h-7 w-7 place-items-center rounded-full bg-white text-slate-600 shadow ring-1 ring-slate-200 hover:text-emerald-700 disabled:opacity-60"
                aria-label="Change profile photo"
              >
                <Camera className="h-3.5 w-3.5" />
              </button>
              <input ref={fileInput} type="file" accept="image/*" className="hidden" onChange={handleAvatar} />
            </div>
            <div className="min-w-0">
              <p className="truncate font-semibold text-ink">{current?.full_name}</p>
              <p className="truncate text-xs text-slate-500">{current?.university_email}</p>
              <p className="mt-1 text-xs text-slate-400">Student ID: {current?.student_id}</p>
            </div>
          </div>

          <form onSubmit={submitDetails} className="mt-5 space-y-4">
            <Field label="Full name" htmlFor="full_name">
              <Input
                id="full_name"
                value={details.full_name}
                onChange={(event) => setDetails((current) => ({ ...current, full_name: event.target.value }))}
              />
            </Field>
            <Field label="Date of birth" htmlFor="dob" hint="Used to keep your profile complete. Optional.">
              <Input
                id="dob"
                type="date"
                max={localInputValue().slice(0, 10)}
                value={details.date_of_birth}
                onChange={(event) => setDetails((current) => ({ ...current, date_of_birth: event.target.value }))}
              />
            </Field>
            <Button type="submit" className="w-full" loading={saveDetails.isPending}>
              Save details
            </Button>
          </form>
        </Card>

        {/* BMI */}
        <Card className="p-5">
          <SectionTitle title="Body mass index" description="A screening measure — not a diagnosis" />
          {bmi ? (
            <div className="space-y-5">
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-4xl font-bold text-ink">{bmi.value.toFixed(1)}</p>
                  <p className="mt-1 text-xs text-slate-500">kg/m²</p>
                </div>
                <Badge tone={bmiTone(bmi.category)}>{bmi.category}</Badge>
              </div>
              <div>
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>Underweight</span><span>Normal</span><span>Overweight</span><span>Obesity</span>
                </div>
                <div className="mt-1 h-2 w-full rounded-full bg-gradient-to-r from-sky-400 via-emerald-500 to-rose-400" />
                <div className="mt-2 flex justify-between text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1"><Ruler className="h-3.5 w-3.5" /> {bmi.height_cm} cm</span>
                  <span className="inline-flex items-center gap-1"><Scale className="h-3.5 w-3.5" /> {bmi.weight_kg} kg</span>
                </div>
              </div>
              <Alert tone="info">
                BMI is a rough population-level screening tool. It does not account for muscle mass, body composition
                or individual health. Use it as one signal among many, never as a diagnosis.
              </Alert>
            </div>
          ) : (
            <Alert tone="info" title="No BMI yet">
              Add your height and weight below to calculate your BMI. It appears once both values are recorded.
            </Alert>
          )}
          {latestWeight && (
            <div className="mt-4 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500">
              Latest recorded weight: <strong className="text-slate-700">{latestWeight} kg</strong>
            </div>
          )}
        </Card>

        {/* Measurement form */}
        <Card className="p-5">
          <SectionTitle title="Add a measurement" description="Record height and weight — save as often as you like" />
          <form onSubmit={submitMeasurement} className="space-y-4">
            <Field label="Height (cm)" htmlFor="height" required>
              <Input
                id="height"
                type="number"
                inputMode="decimal"
                min={50}
                max={260}
                step="0.1"
                placeholder="175"
                value={measurement.height_cm}
                onChange={(event) => setMeasurement((current) => ({ ...current, height_cm: event.target.value }))}
              />
            </Field>
            <Field label="Weight (kg)" htmlFor="weight" required>
              <Input
                id="weight"
                type="number"
                inputMode="decimal"
                min={20}
                max={400}
                step="0.1"
                placeholder="70"
                value={measurement.weight_kg}
                onChange={(event) => setMeasurement((current) => ({ ...current, weight_kg: event.target.value }))}
              />
            </Field>
            <Field label="Date measured" htmlFor="measured_on" hint="Defaults to today">
              <Input
                id="measured_on"
                type="date"
                max={todayISO()}
                value={measurement.measured_on}
                onChange={(event) => setMeasurement((current) => ({ ...current, measured_on: event.target.value }))}
              />
            </Field>
            <Button type="submit" className="w-full" loading={addMeasurement.isPending}>
              <TrendingUp className="h-4 w-4" /> Save measurement
            </Button>
          </form>
        </Card>
      </div>

      {/* Weight chart */}
      <Card className="p-5">
        <SectionTitle title="Weight and BMI history" description="Based on the measurements you recorded" />
        {chartData.length < 2 ? (
          <div className="rounded-xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
            Record at least two measurements to see a trend line.
          </div>
        ) : (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e8eeec" vertical={false} />
                <XAxis dataKey="date" tickLine={false} axisLine={false} fontSize={11} stroke="#94a3b8" />
                <YAxis yAxisId="weight" tickLine={false} axisLine={false} fontSize={11} stroke="#94a3b8" domain={['auto', 'auto']} />
                <YAxis yAxisId="bmi" orientation="right" tickLine={false} axisLine={false} fontSize={11} stroke="#94a3b8" domain={['auto', 'auto']} />
                <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} />
                <Line yAxisId="weight" type="monotone" dataKey="weight" name="Weight (kg)" stroke="#059669" strokeWidth={2.5} dot={{ r: 3 }} />
                <Line yAxisId="bmi" type="monotone" dataKey="bmi" name="BMI" stroke="#0ea5e9" strokeWidth={2} strokeDasharray="4 4" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      {/* History table */}
      <Card className="p-5">
        <SectionTitle title="Measurement history" description={`${data?.measurements.length ?? 0} recorded measurement${(data?.measurements.length ?? 0) === 1 ? '' : 's'}`} />
        {!data || data.measurements.length === 0 ? (
          <div className="rounded-xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
            No measurements yet. Add your first one above.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-slate-500">
                  <th className="py-2 pr-4 font-semibold">Date</th>
                  <th className="py-2 pr-4 font-semibold">Height</th>
                  <th className="py-2 pr-4 font-semibold">Weight</th>
                  <th className="py-2 font-semibold">BMI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {data.measurements.map((row) => (
                  <tr key={row.id}>
                    <td className="py-2.5 pr-4 text-slate-600">{formatDate(row.measured_on)}</td>
                    <td className="py-2.5 pr-4 text-slate-600">{Number(row.height_cm)} cm</td>
                    <td className="py-2.5 pr-4 text-slate-600">{Number(row.weight_kg)} kg</td>
                    <td className="py-2.5">
                      <Badge tone={bmiTone(bmiToneFromValue(Number(row.bmi)))}>{Number(row.bmi).toFixed(1)}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

function bmiToneFromValue(value: number): string {
  if (value < 18.5) return 'Underweight';
  if (value < 25) return 'Normal weight';
  if (value < 30) return 'Overweight';
  return 'Obesity';
}

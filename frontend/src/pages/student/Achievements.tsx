import { useQuery } from '@tanstack/react-query';
import { Award, Lock, Sparkles } from 'lucide-react';
import { get } from '@/lib/api';
import { formatDate } from '@/lib/format';
import {
  Alert,
  Badge,
  Card,
  EmptyState,
  FullPageLoader,
  PageHeader,
  ProgressBar,
  SectionTitle,
} from '@/components/ui';
import type { Achievement } from '@/types';

const ICONS: Record<string, string> = {
  droplets: '💧',
  activity: '🏃',
  target: '🎯',
  flame: '🔥',
  trophy: '🏆',
  award: '🏅',
  calendar: '📅',
  scale: '⚖️',
  star: '⭐',
};

export default function Achievements() {
  const { data, isLoading } = useQuery({
    queryKey: ['achievements'],
    queryFn: () => get<{ achievements: Achievement[]; earnedCount: number; total: number }>('/achievements'),
  });

  if (isLoading) return <FullPageLoader label="Loading achievements…" />;

  const achievements = data?.achievements ?? [];
  const earned = achievements.filter((achievement) => achievement.earned);
  const locked = achievements.filter((achievement) => !achievement.earned);
  const completion = data && data.total > 0 ? data.earnedCount / data.total : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Achievements"
        description="Badges are awarded automatically when your logged activity reaches real milestones."
      />

      <Card className="flex flex-wrap items-center gap-6 p-5">
        <span className="grid h-16 w-16 place-items-center rounded-2xl bg-amber-50 text-3xl">🏆</span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-slate-700">
            {data?.earnedCount ?? 0} of {data?.total ?? 0} badges earned
          </p>
          <ProgressBar value={completion} tone="amber" className="mt-2" label="Badge completion" />
          <p className="mt-1.5 text-xs text-slate-500">Keep logging consistently — badges cannot be bought or manually assigned.</p>
        </div>
        <Badge tone="amber"><Award className="h-3.5 w-3.5" /> {Math.round(completion * 100)}%</Badge>
      </Card>

      {achievements.length === 0 ? (
        <EmptyState
          icon={<Award className="h-6 w-6" />}
          title="No achievements configured"
          description="The achievement catalogue has not been seeded. Ask your administrator to run the seed SQL."
        />
      ) : (
        <>
          <section>
            <SectionTitle title="Earned" description={`${earned.length} badge${earned.length === 1 ? '' : 's'} unlocked`} />
            {earned.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-white/60 px-4 py-8 text-center text-sm text-slate-500">
                No badges yet. Your first one is closer than you think — log some activity today.
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {earned.map((achievement) => (
                  <Card key={achievement.id} className="border-amber-200 bg-gradient-to-br from-amber-50/80 to-white p-5">
                    <div className="flex items-start gap-3">
                      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-amber-100 text-2xl">
                        {ICONS[achievement.icon] ?? '🏅'}
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-ink">{achievement.name}</p>
                        <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{achievement.description}</p>
                        {achievement.earned_at && (
                          <p className="mt-1.5 text-[11px] font-medium text-amber-700">
                            Earned {formatDate(achievement.earned_at)}
                          </p>
                        )}
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </section>

          <section>
            <SectionTitle title="Still to unlock" description={`${locked.length} badge${locked.length === 1 ? '' : 's'} remaining`} />
            {locked.length === 0 ? (
              <Alert tone="success" title="Every badge earned">
                You have unlocked the entire catalogue. That reflects a lot of consistent logging.
              </Alert>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {locked.map((achievement) => (
                  <Card key={achievement.id} className="p-5 opacity-90">
                    <div className="flex items-start gap-3">
                      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-slate-100 text-slate-400">
                        <Lock className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-600">{achievement.name}</p>
                        <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{achievement.description}</p>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      <Alert tone="info" title="Badges are motivational only">
        <span className="flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5" /> Achievements recognise consistency. They are not a measure of health,
          worth or progress compared with anyone else.
        </span>
      </Alert>
    </div>
  );
}

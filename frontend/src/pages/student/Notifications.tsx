import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Bell, BellOff, CheckCheck, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { get, patch, post, withTz } from '@/lib/api';
import { relativeTime } from '@/lib/format';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  FullPageLoader,
  PageHeader,
} from '@/components/ui';
import type { NotificationItem } from '@/types';

const TYPE_TONES: Record<string, 'emerald' | 'sky' | 'amber' | 'teal' | 'slate' | 'rose'> = {
  system: 'slate',
  water: 'sky',
  exercise: 'emerald',
  habit: 'teal',
  goal: 'amber',
  challenge: 'amber',
  announcement: 'teal',
};

export default function Notifications() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => get<{ notifications: NotificationItem[]; unread: number }>(withTz('/notifications?limit=50')),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
    queryClient.invalidateQueries({ queryKey: ['notification-badge'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const markRead = useMutation({
    mutationFn: (id: string) => patch(`/notifications/${id}/read`),
    onSuccess: refresh,
    onError: (error: Error) => toast.error(error.message),
  });

  const markAll = useMutation({
    mutationFn: () => post('/notifications/read-all'),
    onSuccess: () => {
      refresh();
      toast.success('All notifications marked as read.');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  if (isLoading) return <FullPageLoader label="Loading notifications…" />;

  const notifications = data?.notifications ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description="Reminders, challenge updates and announcements. These are in-app messages — the app does not send push notifications."
        actions={
          notifications.length > 0 ? (
            <Button variant="secondary" size="sm" onClick={() => markAll.mutate()} loading={markAll.isPending}>
              <CheckCheck className="h-4 w-4" /> Mark all read
            </Button>
          ) : undefined
        }
      />

      {data && data.unread > 0 && (
        <Alert tone="info" title={`${data.unread} unread`}>
          Unread notifications are highlighted. Open the link in a notification to act on it.
        </Alert>
      )}

      {notifications.length === 0 ? (
        <EmptyState
          icon={<BellOff className="h-6 w-6" />}
          title="No notifications yet"
          description="Wellness reminders, challenge updates and university announcements will appear here once they arrive."
        />
      ) : (
        <Card className="divide-y divide-slate-100">
          {notifications.map((notification) => {
            const unread = !notification.read_at;
            return (
              <article key={notification.id} className={`flex gap-3 p-4 sm:p-5 ${unread ? 'bg-emerald-50/30' : ''}`}>
                <span
                  className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl ${
                    unread ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  <Bell className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className={`text-sm ${unread ? 'font-semibold text-ink' : 'font-medium text-slate-700'}`}>
                      {notification.title}
                    </h2>
                    <Badge tone={TYPE_TONES[notification.type] ?? 'slate'}>{notification.type}</Badge>
                    {unread && <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-label="Unread" />}
                  </div>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600">{notification.body}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
                    <span className="text-slate-400">{relativeTime(notification.created_at)}</span>
                    {notification.link && (
                      <Link
                        to={notification.link}
                        onClick={() => unread && markRead.mutate(notification.id)}
                        className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline"
                      >
                        Open <ExternalLink className="h-3 w-3" />
                      </Link>
                    )}
                    {unread && (
                      <button
                        type="button"
                        onClick={() => markRead.mutate(notification.id)}
                        className="font-medium text-slate-500 hover:text-slate-800"
                      >
                        Mark as read
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </Card>
      )}

      <p className="text-xs leading-relaxed text-slate-500">
        Reminders are generated inside the app only. There is no email, SMS or push delivery. You can switch reminders
        on or off in Settings.
      </p>
    </div>
  );
}

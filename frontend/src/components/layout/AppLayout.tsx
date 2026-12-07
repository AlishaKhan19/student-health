import { useState, type ReactNode } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Award,
  BarChart3,
  Bell,
  Droplets,
  FileText,
  LayoutDashboard,
  LineChart,
  LogOut,
  Megaphone,
  Menu,
  MessageCircle,
  Settings,
  Target,
  Trophy,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { get, withTz } from '@/lib/api';
import { todaysLongDate, initials } from '@/lib/format';
import { cn, Logo } from '@/components/ui';
import type { NotificationItem } from '@/types';

interface NavItem {
  to: string;
  label: string;
  icon: ReactNode;
  end?: boolean;
}

const STUDENT_NAV: NavItem[] = [
  { to: '/app', label: 'Dashboard', icon: <LayoutDashboard className="h-4.5 w-4.5" />, end: true },
  { to: '/app/profile', label: 'Health Profile', icon: <UserRound className="h-4.5 w-4.5" /> },
  { to: '/app/tracking', label: 'Daily Tracking', icon: <Droplets className="h-4.5 w-4.5" /> },
  { to: '/app/goals', label: 'Goals & Habits', icon: <Target className="h-4.5 w-4.5" /> },
  { to: '/app/analytics', label: 'Analytics', icon: <LineChart className="h-4.5 w-4.5" /> },
  { to: '/app/report', label: 'Health Report', icon: <FileText className="h-4.5 w-4.5" /> },
  { to: '/app/challenges', label: 'Challenges', icon: <Trophy className="h-4.5 w-4.5" /> },
  { to: '/app/achievements', label: 'Achievements', icon: <Award className="h-4.5 w-4.5" /> },
  { to: '/app/assistant', label: 'Health Assistant', icon: <MessageCircle className="h-4.5 w-4.5" /> },
  { to: '/app/notifications', label: 'Notifications', icon: <Bell className="h-4.5 w-4.5" /> },
  { to: '/app/settings', label: 'Settings', icon: <Settings className="h-4.5 w-4.5" /> },
];

const ADMIN_NAV: NavItem[] = [
  { to: '/admin', label: 'Dashboard', icon: <LayoutDashboard className="h-4.5 w-4.5" />, end: true },
  { to: '/admin/students', label: 'Students', icon: <Users className="h-4.5 w-4.5" /> },
  { to: '/admin/challenges', label: 'Challenges', icon: <Trophy className="h-4.5 w-4.5" /> },
  { to: '/admin/announcements', label: 'Announcements', icon: <Megaphone className="h-4.5 w-4.5" /> },
  { to: '/admin/reports', label: 'Reports', icon: <BarChart3 className="h-4.5 w-4.5" /> },
];

function NavList({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  return (
    <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Main navigation">
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition',
              isActive
                ? 'bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-600/10'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
            )
          }
        >
          {item.icon}
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}

export default function AppLayout() {
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isAdmin = profile?.role === 'admin';
  const items = isAdmin ? ADMIN_NAV : STUDENT_NAV;

  const { data: badge } = useQuery({
    queryKey: ['notification-badge'],
    queryFn: () => get<{ notifications: NotificationItem[]; unread: number }>(withTz('/notifications?limit=1')),
    enabled: !isAdmin,
    refetchInterval: 120_000,
  });

  const activeItem = [...items].reverse().find((item) =>
    item.end ? location.pathname === item.to : location.pathname.startsWith(item.to),
  );

  async function handleSignOut() {
    await signOut();
    navigate('/', { replace: true });
  }

  return (
    <div className="min-h-screen bg-canvas lg:flex">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-slate-200/80 bg-white lg:flex">
        <div className="flex h-16 items-center border-b border-slate-100 px-5">
          <NavLink to={isAdmin ? '/admin' : '/app'} aria-label="Student Health home">
            <Logo />
          </NavLink>
        </div>
        <NavList items={items} />
        <div className="border-t border-slate-100 p-4">
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-xs font-semibold text-slate-700">Medical disclaimer</p>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
              Student Health supports general wellness tracking. It does not provide medical advice or diagnosis.
            </p>
          </div>
          <p className="mt-3 text-center text-[10px] text-slate-400">Student Health v1.0</p>
        </div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            className="absolute inset-0 bg-ink/40 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative flex h-full w-72 max-w-[82vw] flex-col bg-white shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-slate-100 px-4">
              <Logo />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Close navigation"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <NavList items={items} onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur sm:px-6">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            aria-label="Open navigation"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-ink">{activeItem?.label ?? 'Student Health'}</p>
            <p className="hidden text-xs text-slate-500 sm:block">{todaysLongDate()}</p>
          </div>

          {!isAdmin && (
            <NavLink
              to="/app/notifications"
              className="relative rounded-xl p-2.5 text-slate-600 transition hover:bg-slate-100 hover:text-emerald-700"
              aria-label={`Notifications${badge?.unread ? `, ${badge.unread} unread` : ''}`}
            >
              <Bell className="h-5 w-5" />
              {Boolean(badge?.unread) && (
                <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                  {badge!.unread > 9 ? '9+' : badge!.unread}
                </span>
              )}
            </NavLink>
          )}

          <div className="flex items-center gap-2 border-l border-slate-200 pl-3">
            <NavLink
              to={isAdmin ? '/admin' : '/app/settings'}
              className="flex items-center gap-2 rounded-xl py-1 pl-1 pr-2 transition hover:bg-slate-50"
              aria-label="Your profile"
            >
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt="" className="h-9 w-9 rounded-full object-cover" />
              ) : (
                <span className="grid h-9 w-9 place-items-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-800">
                  {initials(profile?.full_name ?? 'S')}
                </span>
              )}
              <span className="hidden text-left sm:block">
                <span className="block max-w-36 truncate text-sm font-semibold text-ink">
                  {profile?.full_name}
                </span>
                <span className="block text-[11px] capitalize text-slate-500">{profile?.role}</span>
              </span>
            </NavLink>
            <button
              type="button"
              onClick={handleSignOut}
              className="rounded-xl p-2.5 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut className="h-5 w-5" />
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>

        <footer className="px-4 pb-6 text-center text-xs text-slate-400 sm:px-6">
          Student Health · General wellness only · Not a medical service
        </footer>
      </div>
    </div>
  );
}

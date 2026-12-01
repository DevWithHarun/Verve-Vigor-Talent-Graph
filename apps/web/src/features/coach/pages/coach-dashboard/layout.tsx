'use client';

import { Link } from 'wouter';
import {
  Home, Users, Trophy, Dumbbell, MoreHorizontal, X, Zap, Bell,
  ChevronRight, Radio, Search, Link2, MessagesSquare, Inbox, Headphones,
  TrendingUp, ShieldCheck, Calendar, Building2, Settings, LogOut, BarChart3, Sun, Moon,
} from 'lucide-react';
import { usePathname, useRouter } from '@/shared/utils/navigation';
import { cn } from '@/shared/utils/utils';
import { Button } from '@/shared/ui/button';
import { useAuth, useUser, useFirestore, useCollection, useMemoFirebase, useDoc } from '@/integrations/firebase';
import { collection, query, where, doc } from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import { useEffect, useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { ClubMember, UserAccount } from '@/shared/types';
import { Avatar, AvatarFallback, AvatarImage } from '@/shared/ui/avatar';
import { NotificationBell } from '@/features/coach/components/notification-bell';
import { ChatNavButton } from '@/features/messaging';
import { useCoachNotifications } from '@/features/coach/hooks/useCoachNotifications';
import { SupportDialog } from '@/features/support';
import { CoachClubContext } from '@/features/coach/pages/coach-dashboard/coach-context';
import { DashboardErrorBoundary } from '@/features/coach/components/dashboard-error-boundary';
import '@/features/coach/pages/coach-dashboard/theme.css';

const bottomNavItems = [
  { href: '/coach-dashboard', label: 'Home', icon: Home },
  { href: '/coach-dashboard/squad', label: 'Squad', icon: Users },
  { href: '/coach-dashboard/training', label: 'Training', icon: Dumbbell },
  { href: '/coach-dashboard/match-entry', label: 'Match', icon: Trophy },
];

const moreNavGroups = [
  {
    label: 'PLAY',
    items: [
      { href: '/coach-dashboard/live-match', label: 'Live match', icon: Radio },
      { href: '/coach-dashboard/schedule', label: 'Schedule', icon: Calendar },
      { href: '/coach-dashboard/analytics', label: 'Analytics', icon: BarChart3 },
      { href: '/coach-dashboard/stats', label: 'Stats', icon: TrendingUp },
    ],
  },
  {
    label: 'PEOPLE',
    items: [
      { href: '/coach-dashboard/verify', label: 'Verify athletes', icon: ShieldCheck },
      { href: '/coach-dashboard/connect', label: 'Connect', icon: Link2 },
      { href: '/coach-dashboard/messages', label: 'Messages', icon: MessagesSquare },
      { href: '/coach-dashboard/alerts', label: 'Alerts', icon: Bell },
      { href: '/coach-dashboard/notifications', label: 'Notifications', icon: Inbox },
    ],
  },
  {
    label: 'CLUB',
    items: [
      { href: '/coach-dashboard/club', label: 'Club dashboard', icon: Building2 },
      { href: '/coach-dashboard/settings', label: 'Settings', icon: Settings },
      { href: '/coach-dashboard/find-club', label: 'Find club', icon: Search },
    ],
  },
];

const routeTitles: Array<[string, string]> = [
  ['/coach-dashboard', 'Home'],
  ['/messages', 'Messages'],
  ['/coach-dashboard/squad', 'Squad'],
  ['/coach-dashboard/training', 'Training'],
  ['/coach-dashboard/match-entry', 'Match'],
  ['/coach-dashboard/live-match', 'Live match'],
  ['/coach-dashboard/schedule', 'Schedule'],
  ['/coach-dashboard/analytics', 'Analytics'],
  ['/coach-dashboard/stats', 'Stats'],
  ['/coach-dashboard/verify', 'Verify athletes'],
  ['/coach-dashboard/connect', 'Connect'],
  ['/coach-dashboard/notifications', 'Notifications'],
  ['/coach-dashboard/alerts', 'Alerts'],
  ['/coach-dashboard/communications', 'Messages'],
  ['/coach-dashboard/club', 'Club profile'],
  ['/coach-dashboard/find-club', 'Find club'],
  ['/coach-dashboard/settings', 'Settings'],
];

export default function CoachDashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const auth = useAuth();
  const router = useRouter();
  const { user, isUserLoading } = useUser();
  const firestore = useFirestore();
  const [moreOpen, setMoreOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [selectedClubId, setSelectedClubId] = useState('');
  const [clubSelectionLoaded, setClubSelectionLoaded] = useState(false);

  const memberQuery = useMemoFirebase(() => (
    firestore && user?.uid
      ? query(collection(firestore, 'club_members'), where('userId', '==', user.uid), where('status', '==', 'active'))
      : null
  ), [firestore, user?.uid]);
  const { data: memberships, isLoading: membershipLoading } = useCollection<ClubMember>(memberQuery);
  const staffMemberships = useMemo(() => {
    const staffRoles = new Set(['admin', 'coach', 'assistant_coach', 'analyst', 'gk_coach']);
    const byClub = new Map<string, ClubMember>();
    for (const candidate of memberships ?? []) {
      if (staffRoles.has(candidate.role) && !byClub.has(candidate.clubId)) {
        byClub.set(candidate.clubId, candidate);
      }
    }
    return [...byClub.values()];
  }, [memberships]);
  const membership = clubSelectionLoaded
    ? staffMemberships.find(candidate => candidate.clubId === selectedClubId) ?? staffMemberships[0]
    : undefined;
  const clubId = membership?.clubId ?? null;
  const membershipsLoaded = !membershipLoading && clubSelectionLoaded;

  const pendingInviteQuery = useMemoFirebase(() => (
    firestore && user?.uid
      ? query(collection(firestore, 'club_members'), where('userId', '==', user.uid), where('status', '==', 'club_invited'))
      : null
  ), [firestore, user?.uid]);
  const { data: pendingInvites } = useCollection<ClubMember>(pendingInviteQuery);
  const pendingInviteCount = pendingInvites?.length ?? 0;

  const userDocRef = useMemoFirebase(
    () => (firestore && user?.uid ? doc(firestore, 'users', user.uid) : null),
    [firestore, user?.uid]
  );
  const { data: userAccount, isLoading: isAccountLoading } = useDoc<UserAccount>(userDocRef);
  const { notifications, unreadCount, markRead, markAllRead } = useCoachNotifications(clubId, user?.uid ?? null);

  useEffect(() => {
    const savedTheme = window.localStorage.getItem('tg-coach-theme');
    if (savedTheme === 'light' || savedTheme === 'dark') {
      setTheme(savedTheme);
    } else if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
      setTheme('dark');
    }
  }, []);

  useEffect(() => {
    setSelectedClubId(window.localStorage.getItem('tg-coach-club-id') ?? '');
    setClubSelectionLoaded(true);
  }, []);

  useEffect(() => {
    if (!membershipsLoaded || !clubSelectionLoaded) return;
    const selectedMembership = staffMemberships.find(candidate => candidate.clubId === selectedClubId);
    const nextClubId = selectedMembership?.clubId ?? staffMemberships[0]?.clubId ?? '';
    if (nextClubId !== selectedClubId) setSelectedClubId(nextClubId);
    if (nextClubId) window.localStorage.setItem('tg-coach-club-id', nextClubId);
    else window.localStorage.removeItem('tg-coach-club-id');
  }, [membershipsLoaded, clubSelectionLoaded, staffMemberships, selectedClubId]);

  useEffect(() => {
    setMoreOpen(false);
  }, [pathname]);

  useEffect(() => {
    document.body.classList.toggle('bottom-sheet-open', moreOpen);
    return () => document.body.classList.remove('bottom-sheet-open');
  }, [moreOpen]);

  useEffect(() => {
    if (!moreOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMoreOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [moreOpen]);

  useEffect(() => {
    if (!isUserLoading && !user) {
      router.push('/login');
      return;
    }
    if (userAccount && !isAccountLoading) {
      if (userAccount.role === 'scout') router.push('/scout-dashboard');
      else if (userAccount.role === 'athlete') router.push('/');
      else if (userAccount.role === 'club') router.push('/club-dashboard');
    }
  }, [user, isUserLoading, userAccount, isAccountLoading, router]);

  if (isUserLoading) {
    return (
      <div className="coach-dashboard-app flex min-h-dvh items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#08806B]" />
      </div>
    );
  }

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut(auth);
    router.push('/login');
  };

  const isActive = (href: string) => href === '/coach-dashboard'
    ? pathname === href
    : pathname.startsWith(href);
  const currentLabel = routeTitles.find(([route]) => route === '/coach-dashboard'
    ? pathname === route
    : pathname.startsWith(route))?.[1] ?? 'Home';
  const visibleMoreGroups = moreNavGroups.map(group => ({
    ...group,
    items: group.items.filter(item => item.href !== '/coach-dashboard/find-club' || !clubId),
  }));
  const initials = user.displayName
    ? user.displayName.split(' ').map(part => part[0]).join('').slice(0, 2).toUpperCase()
    : user.email?.[0]?.toUpperCase() ?? 'C';

  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    window.localStorage.setItem('tg-coach-theme', nextTheme);
    setTheme(nextTheme);
  };

  return (
    <div className="coach-dashboard-app flex min-h-dvh w-full justify-center" data-theme={theme}>
      <div className="coach-dashboard-frame relative flex h-dvh w-full max-w-none flex-col overflow-hidden">
        <header className="coach-dashboard-header z-20 flex h-14 shrink-0 items-center gap-3 border-b px-4">
          <div className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-[10px] bg-[#0B2A3A] text-[13px] font-extrabold text-white">
            TG
          </div>
          <h1 className="min-w-0 flex-1 truncate text-base font-extrabold">{currentLabel}</h1>
          {staffMemberships.length > 1 && (
            <select
              aria-label="Active club"
              value={membership?.clubId ?? ''}
              onChange={event => {
                setSelectedClubId(event.target.value);
                window.localStorage.setItem('tg-coach-club-id', event.target.value);
              }}
              className="max-w-28 truncate rounded-lg border border-[#CBD5E1] bg-transparent px-2 py-1 text-[10px] font-bold"
            >
              {staffMemberships.map(club => (
                <option key={club.clubId} value={club.clubId}>{club.clubName || club.clubId}</option>
              ))}
            </select>
          )}
          <ChatNavButton />
          <NotificationBell
            notifications={notifications}
            unreadCount={unreadCount}
            onMarkRead={markRead}
            onMarkAllRead={markAllRead}
          />
        </header>

        <main className="min-h-0 flex-1 overflow-y-auto p-4 pb-6">
          <CoachClubContext.Provider
            value={{
              clubId,
              clubName: membership?.clubName ?? '',
              membershipsLoaded,
              userAccount: userAccount ?? null,
            }}
          >
            <DashboardErrorBoundary>{children}</DashboardErrorBoundary>
          </CoachClubContext.Provider>
        </main>

        <nav className="coach-dashboard-nav z-20 flex shrink-0 items-stretch border-t px-1 pb-[env(safe-area-inset-bottom)]">
          {bottomNavItems.map(item => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex flex-1 flex-col items-center justify-center gap-0.5 py-1.5 text-[#5B6B7A] transition-colors',
                  active && 'font-bold text-[#08806B]'
                )}
              >
                {active && <span className="absolute left-1/2 top-0 h-[3px] w-5 -translate-x-1/2 rounded-full bg-[#00B38F]" />}
                <item.icon className={cn('h-[22px] w-[22px]', active && 'scale-110')} />
                <span className="text-[11px] font-bold leading-tight">{item.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            className={cn(
              'flex flex-1 flex-col items-center justify-center gap-0.5 py-1.5 text-[#5B6B7A] transition-colors',
              moreOpen && 'font-bold text-[#08806B]'
            )}
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen(true)}
          >
            <MoreHorizontal className="h-[22px] w-[22px]" />
            <span className="text-[11px] font-bold leading-tight">More</span>
          </button>
        </nav>

        {moreOpen && (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#050C12]/55" onClick={() => setMoreOpen(false)}>
            <section
              className="coach-more-sheet max-h-[85dvh] w-full max-w-none overflow-y-auto rounded-t-[24px] border-t px-4 pb-6 pt-4 shadow-2xl"
              role="dialog"
              aria-modal="true"
              aria-labelledby="coach-more-title"
              onClick={event => event.stopPropagation()}
            >
              <div className="mb-3 flex items-center justify-between border-b border-[#E3EAEF] pb-3">
                <h2 id="coach-more-title" className="text-base font-extrabold">More</h2>
                <Button variant="ghost" size="icon" aria-label="Close menu" onClick={() => setMoreOpen(false)}>
                  <X className="h-5 w-5" />
                </Button>
              </div>

              {visibleMoreGroups.map(group => (
                <div key={group.label}>
                  <p className="mb-1 mt-3 text-[11px] font-extrabold tracking-wide text-[#5B6B7A]">{group.label}</p>
                  {group.items.map(item => {
                    const active = isActive(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMoreOpen(false)}
                        className={cn(
                          'flex items-center gap-3 rounded-xl px-2 py-3 text-sm font-bold text-[#0B1B2B]',
                          active && 'bg-[#E6F7F3] text-[#08806B]'
                        )}
                      >
                        <item.icon className="h-4 w-4 shrink-0" />
                        <span className="flex-1">{item.label}</span>
                        {item.href === '/coach-dashboard/connect' && pendingInviteCount > 0 && (
                          <span className="rounded-full bg-[#00B38F] px-2 py-0.5 text-[10px] font-extrabold text-white">
                            {pendingInviteCount}
                          </span>
                        )}
                        {active && <ChevronRight className="h-4 w-4" />}
                      </Link>
                    );
                  })}
                </div>
              ))}

              <div className="mt-3 space-y-1 border-t border-[#E3EAEF] pt-3">
                <Button variant="ghost" className="w-full justify-start gap-3" onClick={toggleTheme}>
                  {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                  {theme === 'dark' ? 'Light mode' : 'Dark mode'}
                </Button>
                <SupportDialog trigger={
                  <Button variant="ghost" className="w-full justify-start gap-3">
                    <Headphones className="h-4 w-4" />
                    Support
                  </Button>
                } />
                <div className="flex items-center gap-3 px-3 py-2 text-xs text-[#5B6B7A]">
                  <Avatar className="h-8 w-8 rounded-xl">
                    <AvatarImage src={user.photoURL ?? undefined} className="rounded-xl object-cover" />
                    <AvatarFallback className="rounded-xl bg-[#E6F7F3] text-[#08806B]">{initials}</AvatarFallback>
                  </Avatar>
                  <span className="min-w-0 flex-1 truncate font-bold">
                    {user.displayName || user.email}
                  </span>
                </div>
                <Button
                  variant="ghost"
                  className="w-full justify-start gap-3 text-red-600 hover:bg-red-50 hover:text-red-700"
                  onClick={handleSignOut}
                >
                  <LogOut className="h-4 w-4" />
                  Sign out
                </Button>
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}

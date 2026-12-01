'use client';
import { Link } from 'wouter';
import {
  Users,
  Home,
  LogOut,
  BarChart,
  Zap,
  Trophy,
  Calendar,
  Settings,
  ClipboardCheck,
  Activity,
  UserPlus,
  Radio,
  Grid3X3,
  X,
  Bell,
  Building2,
  Unlock,
  CreditCard,
  GraduationCap,
  MoreHorizontal,
  Sun,
  Moon,
  Inbox,
} from 'lucide-react';
import { usePathname, useRouter } from '@/shared/utils/navigation';
import { cn } from '@/shared/utils/utils';
import { Button } from '@/shared/ui/button';
import { useAuth, useUser, useFirestore, useCollection, useMemoFirebase } from '@/integrations/firebase';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import { useState, useEffect } from 'react';
import { Badge } from '@/shared/ui/badge';
import { SupportDialog } from '@/features/support';
import { PushNotificationToggle, PushNotificationPrompt } from '@/features/club/components/push-notification-prompt';
import { DashboardErrorBoundary } from '@/features/coach';
import { ChatNavButton } from '@/features/messaging';
import type { ClubMember } from '@/shared/types';

interface NavItem {
  href: string;
  label: string;
  icon: typeof Home;
  badge?: string;
  pendingBadge?: boolean;
}

const bottomNavItems: (NavItem & { exact?: boolean; isMore?: boolean })[] = [
  { href: '/club-dashboard', label: 'Overview', icon: Home, exact: true },
  { href: '/club-dashboard/athletes', label: 'Squad', icon: Users },
  { href: '/club-dashboard/matches', label: 'Matches', icon: Trophy },
  { href: '/club-dashboard/requests', label: 'Requests', icon: Inbox, pendingBadge: true },
  { href: '#', label: 'More', icon: MoreHorizontal, isMore: true },
];

const moreNavGroups: { heading: string; items: NavItem[] }[] = [
  {
    heading: 'Club',
    items: [
      { href: '/club-dashboard/club-profile', label: 'Club profile', icon: Building2 },
      { href: '/club-dashboard/coaching-staff', label: 'Coaching staff', icon: GraduationCap },
      { href: '/club-dashboard/scouts', label: 'Scouts', icon: UserPlus },
    ],
  },
  {
    heading: 'Play',
    items: [
      { href: '/club-dashboard/practices', label: 'Training', icon: Activity },
      { href: '/club-dashboard/schedule', label: 'Schedule', icon: Calendar },
      { href: '/club-dashboard/stats', label: 'Stats', icon: BarChart },
      { href: '/club-dashboard/live-match', label: 'Live match', icon: Radio, badge: 'LIVE' },
    ],
  },
  {
    heading: 'Admin',
    items: [
      { href: '/club-dashboard/verification', label: 'Verify', icon: ClipboardCheck },
      { href: '/club-dashboard/trial-unlocks', label: 'Trial unlocks', icon: Unlock },
      { href: '/club-dashboard/billing', label: 'Billing', icon: CreditCard },
      { href: '/club-dashboard/settings', label: 'Settings', icon: Settings },
    ],
  },
];

const moreNavItems = moreNavGroups.flatMap(group => group.items);
const allNavItems = [...bottomNavItems.filter(i => !i.isMore), ...moreNavItems];

export default function ClubDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const auth = useAuth();
  const router = useRouter();
  const { user } = useUser();
  const firestore = useFirestore();
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const [isDark, setIsDark] = useState(() => (
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  ));

  const [pendingCount, setPendingCount] = useState(0);

  const clubMemberQuery = useMemoFirebase(() => (
    firestore && user ? query(collection(firestore, 'club_members'), where('userId', '==', user.uid), where('status', '==', 'active')) : null
  ), [firestore, user]);
  const { data: userMemberships } = useCollection<ClubMember>(clubMemberQuery);
  const clubId = userMemberships?.[0]?.clubId;

  useEffect(() => {
    if (!firestore || !clubId) return;

    let athleteCount = 0;
    let staffCount = 0;

    const unsubAthletes = onSnapshot(
      collection(firestore, 'clubs', clubId, 'pendingMembers'),
      (snap) => { athleteCount = snap.size; setPendingCount(athleteCount + staffCount); },
      () => setPendingCount(staffCount)
    );

    const unsubStaff = onSnapshot(
      query(collection(firestore, 'club_members'), where('clubId', '==', clubId), where('status', '==', 'pending')),
      (snap) => { staffCount = snap.size; setPendingCount(athleteCount + staffCount); },
      () => setPendingCount(athleteCount)
    );

    return () => { unsubAthletes(); unsubStaff(); };
  }, [firestore, clubId]);

  useEffect(() => {
    document.body.classList.toggle('bottom-sheet-open', isMoreOpen);
    return () => document.body.classList.remove('bottom-sheet-open');
  }, [isMoreOpen]);

  const handleSignOut = async () => {
    await signOut(auth);
    setIsMoreOpen(false);
    router.push('/login');
  };

  const isActive = (href: string, exact?: boolean) => {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const currentLabel = allNavItems.find(item => isActive(item.href, (item as { exact?: boolean }).exact))?.label || 'Dashboard';

  const toggleTheme = () => {
    const nextIsDark = !document.documentElement.classList.contains('dark');
    document.documentElement.classList.toggle('dark', nextIsDark);
    setIsDark(nextIsDark);
  };

  const renderBadges = (item: NavItem, active: boolean) => (
    <>
      {item.badge && (
        <Badge className="bg-red-600 text-white font-black text-[8px] px-1.5 py-0 h-4 tracking-wider shrink-0">
          {item.badge}
        </Badge>
      )}
      {item.pendingBadge && pendingCount > 0 && !active && (
        <Badge className="bg-primary text-primary-foreground font-black text-[8px] px-1.5 py-0 h-4 min-w-4 tracking-wider shrink-0">
          {pendingCount}
        </Badge>
      )}
    </>
  );

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[980px] flex-col overflow-x-hidden bg-[#F3F6F8] text-[#0B1B2B] dark:bg-[#0A1218] dark:text-slate-100">

      {/* ── Dashboard Header ── */}
      <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2.5 border-b border-[#E3EAEF] bg-white/95 px-4 backdrop-blur dark:border-slate-800 dark:bg-[#0F1A22]/95">
        <div className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[10px] bg-[#0B2A3A] text-[13px] font-extrabold text-white">
          TG
        </div>
        <h1 className="min-w-0 flex-1 truncate text-base font-extrabold">{currentLabel}</h1>
        {pendingCount > 0 && (
          <Link href="/club-dashboard/requests" className="hidden sm:block">
            <Badge className="bg-[#E6F7F3] text-[#08806B] hover:bg-[#E6F7F3]">
              {pendingCount} pending
            </Badge>
          </Link>
        )}
        <Button
          variant="ghost"
          size="icon"
          className="h-9 w-9 shrink-0 rounded-[10px] border border-[#E3EAEF] dark:border-slate-700"
          onClick={toggleTheme}
          aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
        >
          {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>
        <div className="flex items-center gap-1">
          <ChatNavButton />
          <Link href="/club-dashboard/notifications">
            <Button variant="ghost" size="icon" className="h-9 w-9 rounded-[10px]" aria-label="Alerts">
              <Bell className="h-4 w-4" />
            </Button>
          </Link>
          <Link href="/club-dashboard/settings">
            <Button variant="ghost" size="icon" className="h-9 w-9 rounded-[10px]" aria-label="Settings">
              <Settings className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </header>

      {/* Page Content */}
      <main className="flex flex-1 flex-col gap-4 overflow-x-hidden px-4 pb-24 pt-4 sm:px-5 sm:pt-5">
          <div className="mx-auto w-full max-w-[948px]">
            <PushNotificationPrompt clubId={clubId} userId={user?.uid} />
            <DashboardErrorBoundary>
              {children}
            </DashboardErrorBoundary>
          </div>
      </main>

      {/* ── Primary Navigation ── */}
      <nav aria-label="Primary" className="fixed bottom-0 left-1/2 z-40 flex h-16 w-full max-w-[980px] -translate-x-1/2 items-stretch border-t border-[#E3EAEF] bg-white/95 px-1 pb-[env(safe-area-inset-bottom)] shadow-[0_-1px_12px_rgba(0,0,0,0.08)] backdrop-blur dark:border-slate-800 dark:bg-[#0F1A22]/95">
          {bottomNavItems.map((item) => {
            if (item.isMore) {
              return (
                <button
                  key="more"
                  onClick={() => setIsMoreOpen(true)}
                  aria-expanded={isMoreOpen}
                  className={cn(
                    'relative flex flex-1 flex-col items-center justify-center gap-1 py-2 text-[#5B6B7A] transition-colors dark:text-slate-400',
                    isMoreOpen && 'text-[#08806B] dark:text-emerald-300'
                  )}
                >
                  <Grid3X3 className="h-[22px] w-[22px]" />
                  <span className="text-[10px] font-bold leading-tight">More</span>
                </button>
              );
            }
            const active = isActive(item.href, item.exact);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex flex-1 flex-col items-center justify-center gap-1 py-2 transition-colors',
                  active ? 'text-[#08806B] dark:text-emerald-300' : 'text-[#5B6B7A] dark:text-slate-400'
                )}
              >
                {active && (
                  <span className="absolute left-1/2 top-0 h-[3px] w-8 -translate-x-1/2 rounded-full bg-[#00B38F]" />
                )}
                <span className="relative">
                  <item.icon className={cn('h-[22px] w-[22px] transition-transform', active && 'scale-110')} />
                  {item.pendingBadge && pendingCount > 0 && (
                    <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-black leading-none text-white">
                      {pendingCount > 9 ? '9+' : pendingCount}
                    </span>
                  )}
                </span>
                <span className={cn('text-[10px] font-bold leading-tight', active && 'font-extrabold')}>
                  {item.label}
                </span>
              </Link>
            );
          })}
      </nav>

      {/* ── More Bottom Sheet ── */}
        {isMoreOpen && (
          <div className="fixed inset-0 z-[60]">
            <button type="button" className="absolute inset-0 bg-black/55" onClick={() => setIsMoreOpen(false)} aria-label="Close More menu" />
            <div className="absolute bottom-0 left-1/2 max-h-[85dvh] w-full max-w-[980px] -translate-x-1/2 overflow-auto rounded-t-[24px] border-t border-[#E3EAEF] bg-white px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-4 dark:border-slate-800 dark:bg-[#111C25]">
              <div className="flex items-center justify-between p-4 border-b">
                <h2 className="flex items-center gap-2 text-base font-extrabold tracking-tight">
                  <Zap className="h-4 w-4 text-[#00B38F]" />
                  More
                </h2>
                <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" onClick={() => setIsMoreOpen(false)} aria-label="Close More menu">
                  <X className="h-5 w-5" />
                </Button>
              </div>
              <nav aria-label="More destinations" className="space-y-4 py-3">
                {moreNavGroups.map((group) => (
                  <div key={group.heading}>
                    <h3 className="px-2 pb-1 text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#5B6B7A] dark:text-slate-400">{group.heading}</h3>
                    <div className="space-y-0.5">
                      {group.items.map((item) => {
                        const active = isActive(item.href);
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => setIsMoreOpen(false)}
                            aria-current={active ? 'page' : undefined}
                            className={cn(
                              'flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00B38F]',
                              active ? 'bg-[#E6F7F3] text-[#08806B] dark:bg-emerald-950/40 dark:text-emerald-300' : 'text-[#0B1B2B] hover:bg-[#F3F6F8] dark:text-slate-200 dark:hover:bg-slate-800/60'
                            )}
                          >
                            <item.icon className="h-5 w-5 shrink-0" />
                            <span className="flex-1">{item.label}</span>
                            {renderBadges(item, active)}
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </nav>
              <div className="space-y-2 border-t p-3">
                <PushNotificationToggle clubId={clubId} userId={user?.uid} />
                <SupportDialog />
                <Button
                  variant="ghost"
                  className="w-full justify-start text-muted-foreground hover:text-destructive"
                  onClick={handleSignOut}
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  Logout
                </Button>
              </div>
            </div>
          </div>
        )}
    </div>
  );
}

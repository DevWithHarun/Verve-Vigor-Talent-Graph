'use client';

import { useState, useCallback } from 'react';
import type { ScoutProfile, AthleteProfile, SavedAthlete, SearchFilters, SavedSearch, ScoutConnection } from '@/shared/types';
import { signOut } from 'firebase/auth';
import { useAuth, useFirestore, useCollection, useMemoFirebase } from '@/integrations/firebase';
import { collection, doc, setDoc, deleteDoc, query, where } from 'firebase/firestore';
import { useRouter } from '@/shared/utils/navigation';
import { Link } from 'wouter';
import { useToast } from '@/shared/hooks/use-toast';
import { trackEvent } from '@/shared/utils/analytics';
import { ScoutNotificationBell } from '@/features/scout/components/notification-bell';
import { CompareBar } from '@/features/scout/components/compare-bar';
import { ScoutHomeTab } from '@/features/scout/components/home-tab';
import { SearchTab } from '@/features/scout/components/search-tab';
import { MarketplaceTab } from '@/features/scout/components/marketplace-tab';
import { CompareTab } from '@/features/scout/components/compare-tab';
import { SavedAthletesTab } from '@/features/scout/components/saved-athletes-tab';
import { ProfileTab } from '@/features/scout/components/profile-tab';
import { PipelineTab } from '@/features/scout/components/pipeline-tab';
import { SavedSearchesTab } from '@/features/scout/components/saved-searches-tab';
import { ActivityTab } from '@/features/scout/components/activity-tab';
import { SettingsTab } from '@/features/scout/components/settings-tab';
import { SupportDialog } from '@/features/support';
import {
  Home, Search, Store, BarChart2, Bookmark,
  GitPullRequestArrow, Bell, Activity, MoreHorizontal, MessageSquare, UserPlus, Headphones, ChevronRight
} from 'lucide-react';
import { InvitationFormTab } from '@/features/scout/components/invitation-form-tab';
import '@/features/scout/components/scout-dashboard.css';

const TABS = [
  { id: 'home',      label: 'Home',                icon: Home,                 short: 'Home' },
  { id: 'search',    label: 'Search',            icon: Search,              short: 'Search' },
  { id: 'pipeline',  label: 'Pipeline',            icon: GitPullRequestArrow, short: 'Pipeline' },
  { id: 'messages',  label: 'Messages',           icon: MessageSquare,       short: 'Messages' },
  { id: 'alerts',    label: 'Saved Searches',      icon: Bell,                short: 'Alerts' },
  { id: 'market',    label: 'Marketplace',         icon: Store,               short: 'Market' },
  { id: 'compare',   label: 'Compare Athletes',    icon: BarChart2,           short: 'Compare' },
  { id: 'saved',     label: 'Saved Athletes',      icon: Bookmark,            short: 'Saved' },
  { id: 'invitations', label: 'Player Invitations', icon: UserPlus,           short: 'Invite' },
  { id: 'activity',  label: 'My Activity',         icon: Activity,            short: 'Activity' },
] as const;

type TabId = typeof TABS[number]['id'];
type DashboardTabId = TabId | 'more';
type PrimaryTabId = 'home' | 'search' | 'pipeline' | 'messages';
type MoreSection = 'profile' | 'settings';

const BOTTOM_NAV_TABS: PrimaryTabId[] = ['home', 'search', 'pipeline', 'messages'];
const PRIMARY_TAB_IDS = new Set<string>(BOTTOM_NAV_TABS);

export function ScoutDashboardClient({ scoutProfile }: { scoutProfile: ScoutProfile }) {
  const auth = useAuth();
  const router = useRouter();
  const firestore = useFirestore();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<DashboardTabId>('home');
  const [compareList, setCompareList] = useState<AthleteProfile[]>([]);
  const [moreSection, setMoreSection] = useState<MoreSection>('profile');
  const [searchFiltersFromAlert, setSearchFiltersFromAlert] = useState<SearchFilters | undefined>();

  const savedAthletesQuery = useMemoFirebase(() => (
    firestore ? collection(firestore, 'scoutData', scoutProfile.uid, 'savedAthletes') : null
  ), [firestore, scoutProfile.uid]);
  const { data: savedRecords } = useCollection<SavedAthlete>(savedAthletesQuery);
  const savedIds = new Set(savedRecords?.map(r => r.athleteId) || []);

  // ── Shared data fetched once here so tabs don't create duplicate listeners ──
  const allAthletesQuery = useMemoFirebase(() => (
    firestore ? collection(firestore, 'athletes') : null
  ), [firestore]);
  const { data: allAthletes } = useCollection<AthleteProfile>(allAthletesQuery);

  const savedSearchesQuery = useMemoFirebase(() => (
    firestore ? collection(firestore, 'scoutData', scoutProfile.uid, 'savedSearches') : null
  ), [firestore, scoutProfile.uid]);
  const { data: savedSearches } = useCollection<SavedSearch>(savedSearchesQuery);

  const connectionsQuery = useMemoFirebase(() => (
    firestore ? query(collection(firestore, 'scout_connections'), where('scoutId', '==', scoutProfile.uid)) : null
  ), [firestore, scoutProfile.uid]);
  const { data: connections } = useCollection<ScoutConnection>(connectionsQuery);

  const privateNotesQuery = useMemoFirebase(() => (
    firestore ? collection(firestore, 'scoutData', scoutProfile.uid, 'privateNotes') : null
  ), [firestore, scoutProfile.uid]);
  const { data: privateNotes } = useCollection<{ id: string; notes?: string }>(privateNotesQuery);

  const handleCompare = useCallback((athlete: AthleteProfile) => {
    setCompareList(prev => {
      const exists = prev.find(a => a.uid === athlete.uid);
      if (exists) return prev.filter(a => a.uid !== athlete.uid);
      if (prev.length >= 5) return prev;
      return [...prev, athlete];
    });
  }, []);

  const handleSave = useCallback(async (athlete: AthleteProfile) => {
    if (!firestore) return;
    const ref = doc(firestore, 'scoutData', scoutProfile.uid, 'savedAthletes', athlete.uid);
    if (savedIds.has(athlete.uid)) {
      await deleteDoc(ref);
      trackEvent('athlete_unsaved', { athlete_id: athlete.uid });
      toast({ title: 'Removed', description: `${athlete.firstName} removed from saved athletes.` });
    } else {
      await setDoc(ref, { id: athlete.uid, athleteId: athlete.uid, savedAt: new Date().toISOString() });
      trackEvent('athlete_saved', { athlete_id: athlete.uid });
      toast({ title: 'Saved', description: `${athlete.firstName} ${athlete.lastName} added to your saved list.` });
    }
  }, [firestore, scoutProfile.uid, savedIds, toast]);

  const handleUnsave = useCallback(async (athleteId: string) => {
    if (!firestore) return;
    await deleteDoc(doc(firestore, 'scoutData', scoutProfile.uid, 'savedAthletes', athleteId));
    toast({ title: 'Removed from saved athletes.' });
  }, [firestore, scoutProfile.uid, toast]);

  const handleRunSavedSearch = useCallback((filters: SearchFilters) => {
    setSearchFiltersFromAlert(filters);
    setActiveTab('search');
  }, []);

  const handleSignOut = async () => {
    await signOut(auth);
    router.push('/login');
  };

  const activeTabInfo = TABS.find(tab => tab.id === activeTab);
  const moreIsActive = activeTab === 'more' || !PRIMARY_TAB_IDS.has(activeTab);
  const moreTabs = TABS.filter(tab => !PRIMARY_TAB_IDS.has(tab.id));

  return (
    <div className="scout-console-root">
      <div className="scout-console-app">
        <header className="scout-console-header">
          <h1>{activeTab === 'more' ? 'More' : activeTabInfo?.label ?? 'Scout Console'}</h1>
          <ScoutNotificationBell />
        </header>

        <main className="scout-console-main" style={{ paddingBottom: compareList.length ? 130 : undefined }}>
          {activeTab === 'home' && (
            <ScoutHomeTab
              scoutProfile={scoutProfile}
              connections={connections}
              allAthletes={allAthletes}
              savedSearches={savedSearches}
              onOpenSearch={() => setActiveTab('search')}
              onOpenPipeline={() => setActiveTab('pipeline')}
              onOpenMessages={() => setActiveTab('messages')}
              onRunSavedSearch={handleRunSavedSearch}
            />
          )}
          {activeTab === 'search' && (
            <SearchTab
              scoutProfile={scoutProfile}
              compareList={compareList}
              onCompare={handleCompare}
              savedIds={savedIds}
              onSave={handleSave}
              initialFilters={searchFiltersFromAlert}
              allAthletes={allAthletes}
              savedSearches={savedSearches}
            />
          )}
          {activeTab === 'alerts' && (
            <SavedSearchesTab
              scoutProfile={scoutProfile}
              onRunSearch={handleRunSavedSearch}
            />
          )}
          {activeTab === 'market' && (
            <MarketplaceTab
              scoutProfile={scoutProfile}
              compareList={compareList}
              onCompare={handleCompare}
              savedIds={savedIds}
              onSave={handleSave}
              allAthletes={allAthletes}
            />
          )}
          {activeTab === 'compare' && (
            <CompareTab
              compareList={compareList}
              onRemove={uid => setCompareList(p => p.filter(a => a.uid !== uid))}
              onClear={() => setCompareList([])}
            />
          )}
          {activeTab === 'saved' && (
            <SavedAthletesTab
              scoutProfile={scoutProfile}
              compareList={compareList}
              onCompare={handleCompare}
              savedIds={savedIds}
              onUnsave={handleUnsave}
              allAthletes={allAthletes}
              savedRecords={savedRecords}
              privateNotes={privateNotes}
            />
          )}
          {activeTab === 'pipeline' && (
            <PipelineTab scoutProfile={scoutProfile} onGoToSearch={() => setActiveTab('search')} />
          )}
          {activeTab === 'messages' && (
            <div className="scout-home-card scout-home-empty">
              <p className="font-bold">Messages</p>
              <p className="mt-1 text-sm text-muted-foreground">Open the unified messaging inbox to view and reply to conversations.</p>
              <Link href="/messages" className="scout-home-text-action">
                Open Messages
              </Link>
            </div>
          )}
          {activeTab === 'invitations' && (
            <InvitationFormTab scoutProfile={scoutProfile} />
          )}
          {activeTab === 'activity' && (
            <ActivityTab scoutProfile={scoutProfile} />
          )}
          {activeTab === 'more' && (
            <div>
              <div className="scout-console-segmented" role="group" aria-label="More sections">
                <button
                  type="button"
                  aria-pressed={moreSection === 'profile'}
                  onClick={() => setMoreSection('profile')}
                >
                  Profile
                </button>
                <button
                  type="button"
                  aria-pressed={moreSection === 'settings'}
                  onClick={() => setMoreSection('settings')}
                >
                  Settings
                </button>
              </div>
              <section className="scout-console-tools">
                <h2>More tools</h2>
                <div className="scout-console-tool-list">
                  {moreTabs.map(tab => (
                    <button type="button" key={tab.id} onClick={() => setActiveTab(tab.id)}>
                      <tab.icon size={17} aria-hidden="true" />
                      <span>{tab.label}</span>
                      {tab.id === 'compare' && compareList.length > 0 && (
                        <span className="scout-home-badge">{compareList.length}</span>
                      )}
                      <ChevronRight size={16} aria-hidden="true" />
                    </button>
                  ))}
                </div>
                <SupportDialog trigger={
                  <button type="button" className="scout-console-support">
                    <Headphones size={17} aria-hidden="true" />
                    Contact Support
                  </button>
                } />
              </section>
              {moreSection === 'profile'
                ? <ProfileTab scoutProfile={scoutProfile} onSignOut={handleSignOut} />
                : <SettingsTab scoutProfile={scoutProfile} />}
            </div>
          )}
        </main>

        <CompareBar
          compareList={compareList}
          onRemove={uid => setCompareList(p => p.filter(a => a.uid !== uid))}
          onCompare={() => setActiveTab('compare')}
          onClear={() => setCompareList([])}
          bottomOffset={70}
        />

        <nav className="scout-console-nav" aria-label="Scout dashboard">
          {BOTTOM_NAV_TABS.map(tabId => {
            const tab = TABS.find(item => item.id === tabId)!;
            const isActive = activeTab === tabId;
            return (
              <button
                type="button"
                key={tabId}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => setActiveTab(tabId)}
              >
                <tab.icon size={22} aria-hidden="true" />
                {tab.short}
              </button>
            );
          })}
          <button
            type="button"
            aria-current={moreIsActive ? 'page' : undefined}
            onClick={() => setActiveTab('more')}
          >
            <MoreHorizontal size={22} aria-hidden="true" />
            More
          </button>
        </nav>
      </div>
    </div>
  );
}

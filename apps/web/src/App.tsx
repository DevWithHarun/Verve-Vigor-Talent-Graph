import { lazy, Suspense } from 'react';
const PreviewAthlete = lazy(() => import('./__preview-athlete')); // TEMP
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from '@/shared/ui/toaster';
import { TooltipProvider } from '@/shared/ui/tooltip';
import { Route, Switch, Router as WouterRouter } from 'wouter';
import { FirebaseClientProvider } from '@/integrations/firebase/client-provider';
import { PWARegister } from '@/shared/components/pwa-register';
import { DashboardErrorBoundary } from '@/features/coach';
import { Loader2 } from 'lucide-react';

// Static layout imports (synchronous — they're route wrappers)
import CoachDashboardLayout from '@/features/coach/pages/coach-dashboard/layout';
import ClubDashboardLayout from '@/features/club/pages/club-dashboard/layout';
import AnalystDashboardLayout from '@/features/analyst/pages/analyst-dashboard/layout';
import AthleteDashboardLayout from '@/features/athlete/pages/dashboard/layout';

// ─── Lazy page imports ───────────────────────────────────────────────────────

// Root
const HomePage = lazy(() => import('@/components/app-router').then(m => ({ default: m.AppRouter })));

// Auth
const LoginPage = lazy(() => import('@/features/auth/pages/(auth)/login/page'));
const SignupPage = lazy(() => import('@/features/auth/pages/(auth)/signup/page'));
const ForgotPasswordPage = lazy(() => import('@/features/auth/pages/(auth)/forgot-password/page'));
const ResetPasswordPage = lazy(() => import('@/features/auth/pages/(auth)/reset-password/page'));
const VerifyEmailPage = lazy(() => import('@/features/auth/pages/verify-email/page'));
const WaitingListPage = lazy(() => import('@/app/waiting-list/page'));
const GoogleCompletePage = lazy(() => import('@/features/auth/pages/auth/google-complete/page'));

// Onboarding
const OnboardingPage = lazy(() => import('@/features/onboarding/pages/onboarding/page'));
const OnboardingMetricsPage = lazy(() => import('@/features/onboarding/pages/onboarding/metrics/page'));

// Athlete dashboard sub-pages
const AchievementsPage = lazy(() => import('@/features/athlete/pages/dashboard/achievements/page'));
const AddMatchPage = lazy(() => import('@/features/athlete/pages/dashboard/add-match/page'));
const InjuryTrackerPage = lazy(() => import('@/features/athlete/pages/dashboard/injury-tracker/page'));
const InvitesPage = lazy(() => import('@/features/athlete/pages/dashboard/invites/page'));
const DashboardSettingsPage = lazy(() => import('@/features/athlete/pages/dashboard/settings/page'));
const DashboardVerifyPage = lazy(() => import('@/features/athlete/pages/dashboard/verify/page'));
const UpdateAttributesPage = lazy(() => import('@/features/athlete/pages/dashboard/update-attributes/page'));
const AthleteCareerPage = lazy(() => import('@/features/athlete/pages/dashboard/career/page'));

// Coach dashboard
const CoachDashboardPage = lazy(() => import('@/features/coach/pages/coach-dashboard/page'));
const CoachAlertsPage = lazy(() => import('@/features/coach/pages/coach-dashboard/alerts/page'));
const CoachAnalyticsPage = lazy(() => import('@/features/coach/pages/coach-dashboard/analytics/page'));
const CoachClubPage = lazy(() => import('@/features/coach/pages/coach-dashboard/club/page'));
const CoachCommunicationsPage = lazy(() => import('@/features/coach/pages/coach-dashboard/communications/page'));
const CoachConnectPage = lazy(() => import('@/features/coach/pages/coach-dashboard/connect/page'));
const CoachFindClubPage = lazy(() => import('@/features/coach/pages/coach-dashboard/find-club/page'));
const CoachLiveMatchPage = lazy(() => import('@/features/coach/pages/coach-dashboard/live-match/page'));
const CoachMatchEntryPage = lazy(() => import('@/features/coach/pages/coach-dashboard/match-entry/page'));
const CoachMessagesPage = lazy(() => import('@/features/coach/pages/coach-dashboard/messages/page'));
const CoachNotificationsPage = lazy(() => import('@/features/coach/pages/coach-dashboard/notifications/page'));
const CoachSchedulePage = lazy(() => import('@/features/coach/pages/coach-dashboard/schedule/page'));
const CoachSettingsPage = lazy(() => import('@/features/coach/pages/coach-dashboard/settings/page'));
const CoachSquadPage = lazy(() => import('@/features/coach/pages/coach-dashboard/squad/page'));
const CoachStatsPage = lazy(() => import('@/features/coach/pages/coach-dashboard/stats/page'));
const CoachTrainingPage = lazy(() => import('@/features/coach/pages/coach-dashboard/training/page'));
const CoachVerifyPage = lazy(() => import('@/features/coach/pages/coach-dashboard/verify/page'));

// Scout dashboard
const ScoutDashboardPage = lazy(() => import('@/features/scout/pages/scout-dashboard/page'));
const ScoutProfilePage = lazy(() => import('@/features/scout/pages/scout-dashboard/profile/page'));
const ScoutReportPage = lazy(() => import('@/features/scout/pages/scout-dashboard/report/[athleteId]/page'));

// Analyst dashboard
const AnalystDashboardPage = lazy(() => import('@/features/analyst/pages/analyst-dashboard/page'));
const AnalystAnalyticsPage = lazy(() => import('@/features/analyst/pages/analyst-dashboard/analytics/page'));
const AnalystMatchesPage = lazy(() => import('@/features/analyst/pages/analyst-dashboard/matches/page'));
const AnalystMessagesPage = lazy(() => import('@/features/analyst/pages/analyst-dashboard/messages/page'));
const AnalystSquadPage = lazy(() => import('@/features/analyst/pages/analyst-dashboard/squad/page'));

// Club dashboard
const ClubDashboardPage = lazy(() => import('@/features/club/pages/club-dashboard/page'));
const ClubAthletesPage = lazy(() => import('@/features/club/pages/club-dashboard/athletes/page'));
const ClubAthleteReportsPage = lazy(() => import('@/features/club/pages/club-dashboard/athletes/[athleteId]/reports/page'));
const ClubBillingPage = lazy(() => import('@/features/club/pages/club-dashboard/billing/page'));
const ClubProfilePage = lazy(() => import('@/features/club/pages/club-dashboard/club-profile/page'));
const ClubCoachingStaffPage = lazy(() => import('@/features/club/pages/club-dashboard/coaching-staff/page'));
const ClubLiveMatchPage = lazy(() => import('@/features/club/pages/club-dashboard/live-match/page'));
const ClubMatchesPage = lazy(() => import('@/features/club/pages/club-dashboard/matches/page'));
const ClubInboxPage = lazy(() => import('@/features/club/pages/club-dashboard/inbox/page'));
const ClubMessagesPage = lazy(() => import('@/features/club/pages/club-dashboard/messages/page'));
const ClubMessageConversationPage = lazy(() => import('@/features/club/pages/club-dashboard/messages/[conversationId]/page'));
const ClubNotificationsPage = lazy(() => import('@/features/club/pages/club-dashboard/notifications/page'));
const ClubPracticesPage = lazy(() => import('@/features/club/pages/club-dashboard/practices/page'));
const ClubRequestsPage = lazy(() => import('@/features/club/pages/club-dashboard/requests/page'));
const ClubSchedulePage = lazy(() => import('@/features/club/pages/club-dashboard/schedule/page'));
const ClubScoutsPage = lazy(() => import('@/features/club/pages/club-dashboard/scouts/page'));
const ClubSettingsPage = lazy(() => import('@/features/club/pages/club-dashboard/settings/page'));
const ClubSquadChatPage = lazy(() => import('@/features/club/pages/club-dashboard/squad-chat/page'));
const ClubStatsPage = lazy(() => import('@/features/club/pages/club-dashboard/stats/page'));
const ClubTrialUnlocksPage = lazy(() => import('@/features/club/pages/club-dashboard/trial-unlocks/page'));
const ClubVerificationPage = lazy(() => import('@/features/club/pages/club-dashboard/verification/page'));

// Chat
const ChatPage = lazy(() => import('@/features/messaging/pages/chat/page'));
const ChatConversationPage = lazy(() => import('@/features/messaging/pages/chat/[conversationId]/page'));

// Messages
const UnifiedChatPage = lazy(() => import('@/features/messaging/components/unified-chat-page').then(m => ({ default: m.UnifiedChatPage })));
const NewMessagesPage = lazy(() => import('@/features/messaging/pages/messages/page'));
const NewMessageConversationPage = lazy(() => import('@/features/messaging/pages/messages/[conversationId]/page'));

// Public pages
const HelpPage = lazy(() => import('@/features/support/pages/help/page'));
const SupportPage = lazy(() => import('@/features/support/pages/support/page'));
const JobsPage = lazy(() => import('@/features/jobs/pages/jobs/page'));
const JobsAdminDashboardPage = lazy(() => import('@/features/jobs/pages/jobs/admin/dashboard/page'));
const JobsAdminLoginPage = lazy(() => import('@/features/jobs/pages/jobs/admin/login/page'));
const JobsAdminSignupPage = lazy(() => import('@/features/jobs/pages/jobs/admin/signup/page'));
const JobsAdminVerifyEmailPage = lazy(() => import('@/features/jobs/pages/jobs/admin/verify-email/page'));
const InvitePage = lazy(() => import('@/features/invitations/pages/invite/[id]/page'));
const JoinClubPage = lazy(() => import('@/features/invitations/pages/join/club/[clubId]/page'));
const JoinSquadInvitePage = lazy(() => import('@/features/invitations/pages/join/squad/[inviteId]/page'));
const TeamDashboardPage = lazy(() => import('@/features/team').then((module) => ({ default: module.TeamDashboardRedirect })));
const PrivacyPolicyPage = lazy(() => import('@/features/legal').then((module) => ({ default: module.PrivacyPolicyPage })));
const TermsOfUsePage = lazy(() => import('@/features/legal').then((module) => ({ default: module.TermsOfUsePage })));
const FeedPage = lazy(() => import('@/features/feed/pages/feed/page'));
const AthletesPage = lazy(() => import('@/features/discovery/pages/athletes/page'));
const AboutPage = lazy(() => import('@/features/marketing/components/landing-pages').then(m => ({ default: m.AboutContent })));
const FeaturesPage = lazy(() => import('@/features/marketing/components/landing-pages').then(m => ({ default: m.FeaturesContent })));

// Public profile
const ScoutPublicPage = lazy(() => import('@/features/scout/pages/scout/[username]/page'));
const UserProfilePage = lazy(() => import('@/features/athlete/pages/public-profile/page'));

// 404
const NotFoundPage = lazy(() => import('@/shared/pages/not-found'));

// ─── Helpers ─────────────────────────────────────────────────────────────────

const queryClient = new QueryClient();

const Loading = () => (
  <div className="flex h-screen items-center justify-center bg-background">
    <Loader2 className="h-8 w-8 animate-spin" />
  </div>
);

const S = ({ children }: { children: React.ReactNode }) => (
  <Suspense fallback={<Loading />}>{children}</Suspense>
);

// ─── App ─────────────────────────────────────────────────────────────────────

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <FirebaseClientProvider>
        <TooltipProvider>
          <PWARegister />
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
            <DashboardErrorBoundary>
            <Suspense fallback={<Loading />}>
              <Switch>
                <Route path="/__preview-athlete">{() => <S><PreviewAthlete /></S>}</Route>{/* TEMP */}
                {/* ── Auth ── */}
                <Route path="/login">{() => <S><LoginPage /></S>}</Route>
                <Route path="/signup">{() => <S><SignupPage /></S>}</Route>
                <Route path="/forgot-password">{() => <S><ForgotPasswordPage /></S>}</Route>
                <Route path="/reset-password">{() => <S><ResetPasswordPage /></S>}</Route>
                <Route path="/verify-email">{() => <S><VerifyEmailPage /></S>}</Route>
                <Route path="/waiting-list">{() => <S><WaitingListPage /></S>}</Route>
                <Route path="/auth/google-complete">{() => <S><GoogleCompletePage /></S>}</Route>

                {/* ── Onboarding ── */}
                <Route path="/onboarding/metrics">{() => <S><OnboardingMetricsPage /></S>}</Route>
                <Route path="/onboarding/:step?">{() => <S><OnboardingPage /></S>}</Route>

                {/* ── Athlete dashboard sub-pages (layout-wrapped) ── */}
                <Route path="/dashboard/add-match">{() => <AthleteDashboardLayout><S><AddMatchPage /></S></AthleteDashboardLayout>}</Route>
                <Route path="/dashboard/achievements">{() => <AthleteDashboardLayout><S><AchievementsPage /></S></AthleteDashboardLayout>}</Route>
                {/* legacy club-chat → career (kept for deep-links) */}
                <Route path="/dashboard/club-chat">{() => { window.location.replace('/dashboard/career'); return null; }}</Route>
                <Route path="/dashboard/injury-tracker">{() => <AthleteDashboardLayout><S><InjuryTrackerPage /></S></AthleteDashboardLayout>}</Route>
                <Route path="/dashboard/invites">{() => <AthleteDashboardLayout><S><InvitesPage /></S></AthleteDashboardLayout>}</Route>
                <Route path="/dashboard/settings">{() => <AthleteDashboardLayout><S><DashboardSettingsPage /></S></AthleteDashboardLayout>}</Route>
                <Route path="/dashboard/verify">{() => <AthleteDashboardLayout><S><DashboardVerifyPage /></S></AthleteDashboardLayout>}</Route>
                <Route path="/dashboard/update-attributes">{() => <AthleteDashboardLayout><S><UpdateAttributesPage /></S></AthleteDashboardLayout>}</Route>
                <Route path="/dashboard/career">{() => <AthleteDashboardLayout><S><AthleteCareerPage /></S></AthleteDashboardLayout>}</Route>

                {/* ── Coach dashboard (layout-wrapped) ── */}
                <Route path="/coach-dashboard">
                  {() => <CoachDashboardLayout><S><CoachDashboardPage /></S></CoachDashboardLayout>}
                </Route>
                <Route path="/coach-dashboard/alerts">
                  {() => <CoachDashboardLayout><S><CoachAlertsPage /></S></CoachDashboardLayout>}
                </Route>
                <Route path="/coach-dashboard/analytics">
                  {() => <CoachDashboardLayout><S><CoachAnalyticsPage /></S></CoachDashboardLayout>}
                </Route>
                <Route path="/coach-dashboard/club">
                  {() => <CoachDashboardLayout><S><CoachClubPage /></S></CoachDashboardLayout>}
                </Route>
                <Route path="/coach-dashboard/communications">
                  {() => { window.location.replace('/messages'); return null; }}
                </Route>
                <Route path="/coach-dashboard/connect">
                  {() => <CoachDashboardLayout><S><CoachConnectPage /></S></CoachDashboardLayout>}
                </Route>
                <Route path="/coach-dashboard/find-club">
                  {() => <CoachDashboardLayout><S><CoachFindClubPage /></S></CoachDashboardLayout>}
                </Route>
                <Route path="/coach-dashboard/live-match">
                  {() => <CoachDashboardLayout><S><CoachLiveMatchPage /></S></CoachDashboardLayout>}
                </Route>
                <Route path="/coach-dashboard/match-entry">
                  {() => <CoachDashboardLayout><S><CoachMatchEntryPage /></S></CoachDashboardLayout>}
                </Route>
                <Route path="/coach-dashboard/messages">
                  {() => { window.location.replace('/messages'); return null; }}
                </Route>
                <Route path="/coach-dashboard/notifications">
                  {() => <CoachDashboardLayout><S><CoachNotificationsPage /></S></CoachDashboardLayout>}
                </Route>
                <Route path="/coach-dashboard/schedule">
                  {() => <CoachDashboardLayout><S><CoachSchedulePage /></S></CoachDashboardLayout>}
                </Route>
                <Route path="/coach-dashboard/settings">
                  {() => <CoachDashboardLayout><S><CoachSettingsPage /></S></CoachDashboardLayout>}
                </Route>
                <Route path="/coach-dashboard/squad">
                  {() => <CoachDashboardLayout><S><CoachSquadPage /></S></CoachDashboardLayout>}
                </Route>
                <Route path="/coach-dashboard/stats">
                  {() => <CoachDashboardLayout><S><CoachStatsPage /></S></CoachDashboardLayout>}
                </Route>
                <Route path="/coach-dashboard/training">
                  {() => <CoachDashboardLayout><S><CoachTrainingPage /></S></CoachDashboardLayout>}
                </Route>
                <Route path="/coach-dashboard/verify">
                  {() => <CoachDashboardLayout><S><CoachVerifyPage /></S></CoachDashboardLayout>}
                </Route>

                {/* ── Scout dashboard ── */}
                <Route path="/scout-dashboard">{() => <S><ScoutDashboardPage /></S>}</Route>
                <Route path="/scout-dashboard/profile">{() => <S><ScoutProfilePage /></S>}</Route>
                <Route path="/scout-dashboard/report/:athleteId">{() => <S><ScoutReportPage /></S>}</Route>

                {/* ── Analyst dashboard (layout-wrapped) ── */}
                <Route path="/analyst-dashboard">
                  {() => <AnalystDashboardLayout><S><AnalystDashboardPage /></S></AnalystDashboardLayout>}
                </Route>
                <Route path="/analyst-dashboard/analytics">
                  {() => <AnalystDashboardLayout><S><AnalystAnalyticsPage /></S></AnalystDashboardLayout>}
                </Route>
                <Route path="/analyst-dashboard/matches">
                  {() => <AnalystDashboardLayout><S><AnalystMatchesPage /></S></AnalystDashboardLayout>}
                </Route>
                <Route path="/analyst-dashboard/messages">
                  {() => { window.location.replace('/messages'); return null; }}
                </Route>
                <Route path="/analyst-dashboard/squad">
                  {() => <AnalystDashboardLayout><S><AnalystSquadPage /></S></AnalystDashboardLayout>}
                </Route>

                {/* ── Club dashboard (layout-wrapped) ── */}
                <Route path="/club-dashboard">
                  {() => <ClubDashboardLayout><S><ClubDashboardPage /></S></ClubDashboardLayout>}
                </Route>
                <Route path="/club-dashboard/athletes">
                  {() => <ClubDashboardLayout><S><ClubAthletesPage /></S></ClubDashboardLayout>}
                </Route>
                <Route path="/club-dashboard/athletes/:athleteId/reports">
                  {() => <ClubDashboardLayout><S><ClubAthleteReportsPage /></S></ClubDashboardLayout>}
                </Route>
                <Route path="/club-dashboard/billing">
                  {() => <ClubDashboardLayout><S><ClubBillingPage /></S></ClubDashboardLayout>}
                </Route>
                <Route path="/club-dashboard/club-profile">
                  {() => <ClubDashboardLayout><S><ClubProfilePage /></S></ClubDashboardLayout>}
                </Route>
                <Route path="/club-dashboard/coaching-staff">
                  {() => <ClubDashboardLayout><S><ClubCoachingStaffPage /></S></ClubDashboardLayout>}
                </Route>
                <Route path="/club-dashboard/live-match">
                  {() => <ClubDashboardLayout><S><ClubLiveMatchPage /></S></ClubDashboardLayout>}
                </Route>
                <Route path="/club-dashboard/matches">
                  {() => <ClubDashboardLayout><S><ClubMatchesPage /></S></ClubDashboardLayout>}
                </Route>
                <Route path="/club-dashboard/inbox">
                  {() => <ClubDashboardLayout><S><ClubInboxPage /></S></ClubDashboardLayout>}
                </Route>
                <Route path="/club-dashboard/messages">
                  {() => { window.location.replace('/messages'); return null; }}
                </Route>
                <Route path="/club-dashboard/messages/:conversationId">
                  {params => { window.location.replace(`/messages/${params.conversationId}`); return null; }}
                </Route>
                <Route path="/club-dashboard/notifications">
                  {() => <ClubDashboardLayout><S><ClubNotificationsPage /></S></ClubDashboardLayout>}
                </Route>
                <Route path="/club-dashboard/practices">
                  {() => <ClubDashboardLayout><S><ClubPracticesPage /></S></ClubDashboardLayout>}
                </Route>
                <Route path="/club-dashboard/requests">
                  {() => <ClubDashboardLayout><S><ClubRequestsPage /></S></ClubDashboardLayout>}
                </Route>
                <Route path="/club-dashboard/schedule">
                  {() => <ClubDashboardLayout><S><ClubSchedulePage /></S></ClubDashboardLayout>}
                </Route>
                <Route path="/club-dashboard/scouts">
                  {() => <ClubDashboardLayout><S><ClubScoutsPage /></S></ClubDashboardLayout>}
                </Route>
                <Route path="/club-dashboard/settings">
                  {() => <ClubDashboardLayout><S><ClubSettingsPage /></S></ClubDashboardLayout>}
                </Route>
                <Route path="/club-dashboard/squad-chat">
                  {() => <ClubDashboardLayout><S><ClubSquadChatPage /></S></ClubDashboardLayout>}
                </Route>
                <Route path="/club-dashboard/stats">
                  {() => <ClubDashboardLayout><S><ClubStatsPage /></S></ClubDashboardLayout>}
                </Route>
                <Route path="/club-dashboard/trial-unlocks">
                  {() => <ClubDashboardLayout><S><ClubTrialUnlocksPage /></S></ClubDashboardLayout>}
                </Route>
                <Route path="/club-dashboard/verification">
                  {() => <ClubDashboardLayout><S><ClubVerificationPage /></S></ClubDashboardLayout>}
                </Route>
                <Route path="/team-dashboard">{() => <S><TeamDashboardPage /></S>}</Route>

                {/* ── Chat ── */}
                <Route path="/messages">
                  {() => <S><NewMessagesPage /></S>}
                </Route>
                <Route path="/messages/:conversationId">
                  {() => <S><NewMessageConversationPage /></S>}
                </Route>
                <Route path="/chat">{() => { window.location.replace('/messages'); return null; }}</Route>
                <Route path="/chat/:conversationId">{params => { window.location.replace(`/messages/${params.conversationId}`); return null; }}</Route>

                {/* ── Admin & Jobs portal ── */}
                <Route path="/admin">{() => <S><JobsAdminDashboardPage /></S>}</Route>
                <Route path="/admin/dashboard">{() => <S><JobsAdminDashboardPage /></S>}</Route>
                <Route path="/superadmin">{() => <S><JobsAdminDashboardPage /></S>}</Route>
                <Route path="/admin/login">{() => <S><JobsAdminLoginPage /></S>}</Route>
                <Route path="/jobs/admin/dashboard">{() => <S><JobsAdminDashboardPage /></S>}</Route>
                <Route path="/jobs/admin/login">{() => <S><JobsAdminLoginPage /></S>}</Route>
                <Route path="/jobs/admin/signup">{() => <S><JobsAdminSignupPage /></S>}</Route>
                <Route path="/jobs/admin/verify-email">{() => <S><JobsAdminVerifyEmailPage /></S>}</Route>
                <Route path="/jobs">{() => <S><JobsPage /></S>}</Route>

                {/* ── Misc public pages ── */}
                <Route path="/about">{() => <S><AboutPage /></S>}</Route>
                <Route path="/features">{() => <S><FeaturesPage /></S>}</Route>
                <Route path="/support">{() => <S><SupportPage /></S>}</Route>
                <Route path="/help">{() => <S><HelpPage /></S>}</Route>
                <Route path="/invite/:id">{() => <S><InvitePage /></S>}</Route>
                <Route path="/join/club/:clubId">{() => <S><JoinClubPage /></S>}</Route>
                <Route path="/join/squad/:inviteId">{() => <S><JoinSquadInvitePage /></S>}</Route>
                <Route path="/privacy-policy">{() => <S><PrivacyPolicyPage /></S>}</Route>
                <Route path="/terms-of-use">{() => <S><TermsOfUsePage /></S>}</Route>
                <Route path="/feed">{() => <S><FeedPage /></S>}</Route>
                <Route path="/athletes">{() => <S><AthletesPage /></S>}</Route>

                {/* ── Dynamic public routes (must come last) ── */}
                <Route path="/scout/:username">{() => <S><ScoutPublicPage /></S>}</Route>
                <Route path="/:username">{() => <S><UserProfilePage /></S>}</Route>

                {/* ── Home (root — contains AppRouter with auth-based redirect) ── */}
                <Route path="/">{() => <S><HomePage /></S>}</Route>

                {/* ── 404 ── */}
                <Route>{() => <S><NotFoundPage /></S>}</Route>
              </Switch>
            </Suspense>
            </DashboardErrorBoundary>
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </FirebaseClientProvider>
    </QueryClientProvider>
  );
}

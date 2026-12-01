'use client';

import { useUser, useFirestore, useDoc, useMemoFirebase } from '@/integrations/firebase';
import { doc } from 'firebase/firestore';
import { useRouter } from '@/shared/utils/navigation';
import type { UserAccount, AthleteProfile } from '@/shared/types';
import { useEffect, useState, lazy, Suspense } from 'react';
import { DashboardSkeleton } from '@/features/athlete';
import { Loader2 } from 'lucide-react';
import { clearPendingSquadInvitePath, getPendingSquadInvitePath } from '@/features/club';

const LandingPage = lazy(() =>
  import('@/features/marketing/components/landing-page').then(mod => ({ default: mod.LandingPage }))
);

const AthleteDashboard = lazy(() =>
  import('@/features/athlete').then(mod => ({ default: mod.AthleteDashboard }))
);

export function AppRouter() {
    const { user, isUserLoading } = useUser();
    const router = useRouter();
    const firestore = useFirestore();

    const [destination, setDestination] = useState<'loading' | 'landing' | 'dashboard' | 'redirect'>('loading');

    const userDocRef = useMemoFirebase(() => (user?.uid ? doc(firestore, 'users', user.uid) : null), [user?.uid, firestore]);
    const { data: userAccount, isLoading: isUserAccountLoading } = useDoc<UserAccount>(userDocRef);
    
    const isAthlete = userAccount?.role === 'athlete';
    const athleteDocRef = useMemoFirebase(() => (isAthlete && user?.uid ? doc(firestore, 'athletes', user.uid) : null), [isAthlete, user?.uid, firestore]);
    const { data: athleteProfile } = useDoc<AthleteProfile>(athleteDocRef);

    useEffect(() => {
        const isDataLoading = isUserLoading || isUserAccountLoading;
        if (isDataLoading) {
            setDestination('loading');
            return;
        }

        if (!user) {
            setDestination('landing');
            return;
        }

        if (!user.emailVerified && !userAccount?.isEmailVerified) {
            router.push('/verify-email');
            setDestination('redirect');
            return;
        }

        if (userAccount?.profileCompleted) {
            const pendingInvitePath = getPendingSquadInvitePath();
            if (userAccount.role === 'athlete' && pendingInvitePath) {
                clearPendingSquadInvitePath();
                router.push(pendingInvitePath);
                setDestination('redirect');
                return;
            }
            if (userAccount.role === 'athlete') {
                setDestination('dashboard');
            } else if (userAccount.role === 'coach') {
                router.push('/coach-dashboard');
                setDestination('redirect');
            } else if (userAccount.role === 'scout') {
                router.push('/scout-dashboard');
                setDestination('redirect');
            } else if (userAccount.role === 'analyst') {
                router.push('/analyst-dashboard');
                setDestination('redirect');
            } else if (userAccount.role === 'club') {
                router.push('/club-dashboard');
                setDestination('redirect');
            } else {
                setDestination('landing');
            }
            return;
        }
        
        if (userAccount?.onboardingStep === 'waiting_list') {
            router.push('/waiting-list');
            setDestination('redirect');
            return;
        }
        
        router.push('/onboarding');
        setDestination('redirect');

    }, [
        user, 
        userAccount, 
        isUserLoading, 
        isUserAccountLoading,
        router
    ]);

    if (destination === 'loading' || destination === 'redirect') {
        if (user && (userAccount?.role === 'athlete' || userAccount?.role === 'coach')) {
            return <DashboardSkeleton />;
        }
        return <div className="flex h-screen items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin" /></div>;
    }

    if (destination === 'dashboard' && userAccount) {
        return (
            <Suspense fallback={<DashboardSkeleton />}>
                <AthleteDashboard userAccount={userAccount} athleteProfile={athleteProfile ?? undefined} />
            </Suspense>
        );
    }

    return (
        <Suspense fallback={<div className="flex h-screen items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin" /></div>}>
            <LandingPage />
        </Suspense>
    );
}

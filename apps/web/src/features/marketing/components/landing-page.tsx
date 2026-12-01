'use client';

import React, { useState } from 'react';
import { AuthModal } from '@/features/marketing/components/auth-modal';
import { LandingSupportBot } from '@/features/marketing/components/support-bot';
import {
  TgHeader,
  TgHero,
  TgPlatform,
  TgHowItWorks,
  TgImpact,
  TgFooter,
  TgMobileBottomNav,
} from '@/features/marketing/components/landing-v2';

export function LandingPage() {
  const [authModalOpen, setAuthModalOpen] = useState(false);

  return (
    <div className="tg-landing min-h-screen pb-[4.25rem] selection:bg-[var(--tg-teal)] selection:text-black md:pb-0">
      <TgHeader />
      <AuthModal isOpen={authModalOpen} onClose={() => setAuthModalOpen(false)} />

      <main>
        <TgHero onOpenAuth={() => setAuthModalOpen(true)} />
        <TgPlatform />
        <TgHowItWorks />
        <TgImpact />
      </main>

      <TgFooter />

      {/* Mobile bottom navigation: Home, Feed, Athletes, Discovery, Support */}
      <TgMobileBottomNav />

      {/* Talent Graph AI support bot */}
      <LandingSupportBot />
    </div>
  );
}

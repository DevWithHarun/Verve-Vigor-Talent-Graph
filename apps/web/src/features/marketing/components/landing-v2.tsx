'use client';

import React, { useState } from 'react';
import { Link, useLocation } from 'wouter';
import { LandingSupportBot } from '@/features/marketing/components/support-bot';
import '@/features/marketing/components/landing-v2.css';

interface SectionProps {
  onOpenAuth?: () => void;
}

/* ───────────────────────── shared bits ───────────────────────── */

const btnFill =
  'inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[var(--tg-teal)] px-7 text-sm font-bold text-[#032a25] transition hover:brightness-110';
const btnOut =
  'inline-flex h-12 items-center justify-center gap-2 rounded-full border border-white/25 bg-white/5 px-7 text-sm font-semibold text-white transition hover:border-[var(--tg-teal)]';

function LogoMark({ size = 'h-9 w-9' }: { size?: string }) {
  return (
    <img
      src="/icons/logo-transparent.png"
      alt="Talent Graph Logo"
      className={`${size} shrink-0 rounded-xl bg-black object-contain p-0.5 shadow-sm`}
    />
  );
}

/* ───────────────────────── header ───────────────────────── */

export function TgHeader() {
  const [open, setOpen] = useState(false);
  const [location] = useLocation();
  const links = [
    { href: '/', label: 'Home', route: true },
    { href: '/about', label: 'About', route: true },
    { href: '/features', label: 'Features', route: true },
    { href: '/#athletes', label: 'For Athletes' },
    { href: '/#scouts', label: 'For Coaches & Clubs' },
    { href: '/support', label: 'Contact', route: true },
  ];
  const isActive = (href: string) => href === location && href !== '/support';
  const cls = (href: string) =>
    `border-b-2 pb-1 text-xs font-medium transition hover:text-[var(--tg-teal)] ${
      isActive(href) ? 'border-[var(--tg-teal)] text-white' : 'border-transparent text-white/85'
    }`;
  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-[var(--tg-bg)]/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:h-20 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <LogoMark />
          <span className="flex flex-col leading-none">
            <span className="tg-heading text-sm font-bold uppercase tracking-[0.2em] text-white sm:text-base">
              Talent Graph
            </span>
            <span className="mt-1 hidden text-[10px] font-medium text-[var(--tg-muted)] sm:block">
              A Verve &amp; Vigor company
            </span>
          </span>
        </Link>

        <nav className="hidden items-center gap-7 xl:flex" aria-label="Main navigation">
          {links.map((l) =>
            l.route ? (
              <Link key={l.label} href={l.href} className={cls(l.href)}>{l.label}</Link>
            ) : (
              <a key={l.label} href={l.href} className={cls(l.href)}>{l.label}</a>
            ),
          )}
          <Link href="/feed" className={cls('/feed')}>Sports Feed</Link>
        </nav>

        <div className="flex items-center gap-2">
          <Link href="/login" className="hidden h-10 items-center rounded-full px-4 text-sm font-semibold text-white/80 transition hover:text-white sm:inline-flex">
            Log In
          </Link>
          <Link href="/signup" className="hidden h-10 items-center rounded-full border border-[var(--tg-teal)] bg-[var(--tg-teal)]/10 px-5 text-xs font-bold text-[var(--tg-teal)] transition hover:bg-[var(--tg-teal)] hover:text-[#032a25] sm:inline-flex">
            Join Talent Graph
          </Link>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-transparent text-white xl:hidden"
          >
            <i className={`fa-solid ${open ? 'fa-xmark' : 'fa-bars'} text-lg`}></i>
          </button>
        </div>
      </div>

      {open && (
        <nav className="border-t border-white/10 bg-[var(--tg-bg)] px-4 pb-5 pt-3 xl:hidden" aria-label="Mobile navigation">
          {[...links, { href: '/feed', label: 'Sports Feed', route: true }].map((l) => {
            const inner = (
              <>
                {l.label} <i className="fa-solid fa-chevron-right text-xs text-white/40"></i>
              </>
            );
            const c = `flex items-center justify-between rounded-xl px-3 py-3 text-sm font-semibold hover:bg-white/5 ${isActive(l.href) ? 'text-[var(--tg-teal)]' : 'text-white'}`;
            return l.route ? (
              <Link key={l.label} href={l.href} onClick={() => setOpen(false)} className={c}>{inner}</Link>
            ) : (
              <a key={l.label} href={l.href} onClick={() => setOpen(false)} className={c}>{inner}</a>
            );
          })}
          <div className="mt-3 flex flex-col gap-2 border-t border-white/10 pt-4">
            <Link href="/signup" onClick={() => setOpen(false)} className={btnFill}>Join Talent Graph</Link>
            <Link href="/login" onClick={() => setOpen(false)} className={btnOut}>Log In</Link>
          </div>
        </nav>
      )}
    </header>
  );
}

/* ───────────────────────── hero ───────────────────────── */

export function TgHero({ onOpenAuth }: SectionProps) {
  return (
    <section id="top" className="relative isolate overflow-hidden">
      <img src="/landing/hero.jpg" alt="" className="absolute inset-0 -z-20 h-full w-full object-cover object-[70%_20%]" fetchPriority="high" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[var(--tg-bg)] via-[var(--tg-bg)]/70 to-transparent lg:via-[var(--tg-bg)]/55 lg:to-transparent" />
      <div className="absolute inset-x-0 bottom-0 -z-10 h-32 bg-gradient-to-t from-[var(--tg-bg)] to-transparent" />

      <div className="mx-auto max-w-7xl px-4 pb-20 pt-16 sm:px-6 lg:min-h-[640px] lg:px-8 lg:pb-24 lg:pt-24">
        <div className="max-w-xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--tg-teal)]">
            The Verified Athlete Talent Platform
          </p>
          <h1 className="tg-heading mt-4 text-4xl font-bold leading-[1.1] tracking-tight sm:text-5xl">
            Talent Graph
            <span className="block text-[var(--tg-teal)]">More Than a Profile.</span>
            <span className="block text-[var(--tg-teal)]">It&rsquo;s Proof.</span>
          </h1>
          <p className="mt-5 max-w-md text-[15px] leading-relaxed text-white/90">
            Verified profiles. Real progress. Greater opportunities. Talent Graph connects athletes with coaches,
            scouts, clubs and academies &mdash; using data, not hype.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/signup" className={btnFill}>
              Join Talent Graph <i className="fa-solid fa-arrow-right text-xs"></i>
            </Link>
            <a href="#how-it-works" className={btnOut}>
              <i className="fa-solid fa-circle-play text-[var(--tg-teal)]"></i> Watch How It Works
            </a>
          </div>
          <div className="mt-7 flex max-w-xs items-center gap-3 text-xs text-[var(--tg-muted)]">
            <div className="flex -space-x-2">
              {['from-amber-300 to-amber-700', 'from-orange-200 to-orange-800', 'from-amber-200 to-stone-700', 'from-yellow-200 to-amber-800'].map((g, i) => (
                <span key={i} className={`flex h-8 w-8 items-center justify-center rounded-full border-2 border-[var(--tg-bg)] bg-gradient-to-br ${g}`}>
                  <i className="fa-solid fa-user text-[10px] text-black/50"></i>
                </span>
              ))}
            </div>
            <span>Join 170+ athletes, 14 scouts and 30+ clubs already on Talent Graph</span>
          </div>
        </div>

        <div aria-hidden="true" className="tg-script pointer-events-none absolute right-[6%] top-24 hidden -rotate-[8deg] text-3xl leading-tight text-white/90 lg:block">
          Real Talent.<br />Verified.
          <span className="mt-1 block h-0.5 w-28 translate-x-4 bg-gradient-to-r from-transparent to-white/80"></span>
        </div>

        <div className="absolute bottom-10 right-8 hidden items-center gap-3 rounded-xl border border-[var(--tg-line)] bg-[#061921]/75 px-5 py-3 backdrop-blur-md lg:flex">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--tg-teal)] text-[11px] font-bold text-[#032a25]">
            <i className="fa-solid fa-check"></i>
          </span>
          <div>
            <div className="text-sm font-semibold">Verified Athlete</div>
            <div className="text-[10px] text-[var(--tg-muted)]">Training data &bull; Identity &bull; Performance</div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────── platform cards ───────────────────────── */

const CARDS = [
  { id: 'athletes', icon: 'fa-person-running', title: 'For Athletes', img: '/landing/athlete.jpg', pos: 'object-[60%_20%]', href: '/signup', text: 'Build your verified profile, track your progress, and get noticed by the right people.' },
  { id: 'scouts', icon: 'fa-user-group', title: 'For Coaches & Scouts', img: '/landing/scout.jpg', pos: 'object-[35%_40%]', href: '/signup', text: 'Discover verified talent, compare performance, and contact athletes directly.' },
  { id: 'clubs', icon: 'fa-building-columns', title: 'For Clubs & Academies', img: '/landing/coach.jpg', pos: 'object-[48%_25%]', href: '/signup', text: 'Manage your squad, run recruitment, and track development pipelines.' },
  { id: 'opportunities', icon: 'fa-magnifying-glass', title: 'The Opportunity Hub', img: '/landing/opportunity.jpg', pos: 'object-[45%_40%]', href: '/jobs', text: 'From trials to scholarships, find the right opportunities for your next step.' },
];

export function TgPlatform() {
  return (
    <section className="border-t border-[var(--tg-line)] bg-[var(--tg-bg2)] py-14 sm:py-16">
      <div className="mx-auto max-w-7xl px-4 text-center sm:px-6 lg:px-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--tg-teal)]">The Platform</p>
        <h2 className="tg-heading mt-3 text-2xl font-bold sm:text-3xl">
          Built for Every Player&rsquo;s <span className="text-[var(--tg-teal)]">Journey</span>
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-[var(--tg-muted)]">
          Whether you&rsquo;re an athlete chasing your dream, a coach finding talent, or a club building the next
          generation &mdash; <span className="text-[var(--tg-teal)]">Talent Graph</span> gives you the tools, trust
          and visibility to move forward.
        </p>

        <div className="mt-10 grid gap-4 text-left sm:grid-cols-2 lg:grid-cols-4">
          {CARDS.map((c) => (
            <Link
              key={c.id}
              href={c.href}
              id={c.id}
              className="tg-card group relative flex h-72 scroll-mt-24 flex-col justify-end overflow-hidden rounded-xl border border-[var(--tg-line)] bg-[var(--tg-card)] p-5 transition hover:border-[var(--tg-teal)]"
            >
              <img src={c.img} alt="" loading="lazy" className={`tg-card-photo absolute inset-x-0 top-0 h-3/5 w-full object-cover ${c.pos}`} />
              <div className="absolute inset-0 bg-gradient-to-t from-[var(--tg-card)] from-40% via-[var(--tg-card)]/60 via-65% to-transparent" />
              <span className="relative mb-3 flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--tg-teal)] bg-[#061921]/80 text-[var(--tg-teal)]">
                <i className={`fa-solid ${c.icon} text-sm`}></i>
              </span>
              <h3 className="tg-heading relative text-base font-bold">{c.title}</h3>
              <p className="relative mt-1.5 text-xs leading-relaxed text-[var(--tg-muted)]">{c.text}</p>
              <i className="fa-solid fa-arrow-right relative mt-3 text-sm text-[var(--tg-teal)] transition group-hover:translate-x-1"></i>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────── how it works ───────────────────────── */

function Stat({ v, l }: { v: string; l: string }) {
  return (
    <div className="rounded-lg border border-[var(--tg-line)] bg-white/[0.04] px-2 py-3 text-center">
      <div className="tg-heading text-xl font-bold">{v}</div>
      <div className="text-[9px] text-[var(--tg-muted)]">{l}</div>
    </div>
  );
}

export function TgHowItWorks() {
  const steps = [
    { icon: 'fa-person-running', t: 'Create Your Profile', d: 'Add your identity, skills, position and verified data.' },
    { icon: 'fa-shield-halved', t: 'Get Verified', d: 'Persona, coach, club and performance verification.' },
    { icon: 'fa-bullseye', t: 'Connect & Grow', d: 'Be discovered, get matched, and unlock opportunities.' },
  ];
  return (
    <section id="how-it-works" className="scroll-mt-20 border-t border-[var(--tg-line)] py-14 sm:py-16">
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-[1fr_1.25fr] lg:px-8">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--tg-teal)]">How It Works</p>
          <h2 className="tg-heading mt-3 text-3xl font-bold leading-tight">
            Verified Talent.<br />Real Opportunities.
          </h2>
          <ol className="mt-8 space-y-6">
            {steps.map((s) => (
              <li key={s.t} className="flex items-start gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[var(--tg-teal)] text-[var(--tg-teal)]">
                  <i className={`fa-solid ${s.icon}`}></i>
                </span>
                <div>
                  <div className="text-sm font-semibold">{s.t}</div>
                  <div className="text-xs text-[var(--tg-muted)]">{s.d}</div>
                </div>
              </li>
            ))}
          </ol>
          <Link href="/signup" className="mt-8 inline-flex h-11 items-center gap-2 rounded-full border border-[var(--tg-teal)] px-6 text-xs font-semibold text-[var(--tg-teal)] transition hover:bg-[var(--tg-teal)]/10">
            Explore All Features <i className="fa-solid fa-arrow-right text-[10px]"></i>
          </Link>
        </div>

        {/* product mockups (sample data) */}
        <div className="flex items-end justify-center gap-4 lg:justify-end" aria-label="Sample athlete profile">
          <div className="w-full max-w-md rounded-2xl border border-[var(--tg-line)] bg-gradient-to-br from-[#0c2a36] to-[#071b24] p-4 shadow-[0_0_40px_rgba(45,226,195,0.08)]">
            <div className="flex items-center gap-3">
              <img src="/landing/hero.jpg" alt="" className="h-16 w-14 rounded-lg object-cover" style={{ objectPosition: '78% 22%' }} />
              <div>
                <div className="flex items-center gap-2 text-sm font-bold">
                  Laban Murithi
                  <span className="rounded-full border border-[var(--tg-teal)] px-2 py-px text-[8px] font-medium text-[var(--tg-teal)]">
                    <i className="fa-solid fa-check mr-1"></i>Verified
                  </span>
                </div>
                <div className="text-[10px] text-[var(--tg-muted)]">Midfielder | Coast Titans</div>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5 text-[9px]">
              {['Kenya', 'U18', '175 cm', 'Coast Titans'].map((t) => (
                <span key={t} className="rounded-full bg-white/[0.07] px-2.5 py-1">{t}</span>
              ))}
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2">
              <Stat v="88" l="Performance" />
              <Stat v="84" l="Efficiency" />
              <Stat v="91" l="Consistency" />
            </div>
            <div className="mt-4 flex justify-between border-t border-[var(--tg-line)] pt-3 text-[11px] font-semibold">
              <span>Recent Matches</span><i className="fa-solid fa-arrow-right text-[var(--tg-muted)]"></i>
            </div>
            <div className="mt-2 flex items-center justify-between rounded-lg bg-white/[0.04] px-3 py-2 text-[10px]">
              <span>Coast Titans <b className="mx-1">2 - 1</b> Rival FC</span>
              <span className="rounded-md bg-[var(--tg-teal)]/15 px-2 py-1 text-[8px] text-[var(--tg-teal)]">Match Report</span>
            </div>
            <div className="mt-2 text-right text-[8px] text-[var(--tg-muted)]">Sample profile</div>
          </div>

          <div className="hidden w-36 shrink-0 rounded-[26px] border-[3px] border-[#1d3c48] bg-[#06161e] p-3 shadow-[0_0_30px_rgba(45,226,195,0.25)] sm:block">
            <div className="text-[8px] font-semibold text-[var(--tg-teal)]">Talent Graph</div>
            <img src="/landing/hero.jpg" alt="" className="mt-2 h-10 w-9 rounded-md object-cover" style={{ objectPosition: '78% 22%' }} />
            <div className="mt-1 text-[8px] font-bold">Laban Murithi</div>
            <div className="mt-2 grid grid-cols-3 gap-1">
              {['88', '84', '91'].map((n) => (
                <div key={n} className="rounded-md border border-[var(--tg-line)] bg-white/[0.04] py-1 text-center text-[10px] font-bold">{n}</div>
              ))}
            </div>
            <div className="mt-2 space-y-1.5 text-[8px] text-[var(--tg-muted)]">
              {['Profile', 'Performance', 'Videos', 'Matches', 'Opportunities'].map((m) => (
                <div key={m} className="rounded-md border border-[var(--tg-line)] px-2 py-1.5">{m}</div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────── impact ───────────────────────── */

export function TgImpact() {
  const nums = [
    { icon: 'fa-user', v: '170+', l: 'Registered Athletes' },
    { icon: 'fa-magnifying-glass', v: '14', l: 'Scouts' },
    { icon: 'fa-building-columns', v: '30+', l: 'Clubs & Academies' },
  ];
  return (
    <section id="about" className="relative isolate scroll-mt-20 overflow-hidden border-t border-[var(--tg-line)] py-14 sm:py-16">
      <img src="/landing/hero.jpg" alt="" loading="lazy" className="absolute inset-0 -z-20 h-full w-full object-cover object-[80%_30%]" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[var(--tg-bg)] via-[var(--tg-bg)]/85 to-[var(--tg-bg)]/50" />
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-[1.4fr_1fr] lg:px-8">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--tg-teal)]">Real Impact</p>
          <h2 className="tg-heading mt-3 text-3xl font-bold leading-tight">
            Numbers That<br />Tell a Bigger Story.
          </h2>
          <p className="mt-3 text-sm text-[var(--tg-muted)]">More visibility. More verified talent. More opportunities.</p>
          <div className="mt-8 grid max-w-xl grid-cols-3 divide-x divide-[var(--tg-line)]">
            {nums.map((n, i) => (
              <div key={n.l} className={i === 0 ? 'pr-4' : 'px-4'}>
                <i className={`fa-solid ${n.icon} mb-2 block text-xl text-[var(--tg-teal)]`}></i>
                <div className="tg-heading text-3xl font-bold">{n.v}</div>
                <div className="text-[11px] text-[var(--tg-muted)]">{n.l}</div>
              </div>
            ))}
          </div>
        </div>
        <blockquote className="max-w-xs text-sm italic leading-relaxed text-white/90 lg:justify-self-end">
          Data, not hype. Every profile on Talent Graph is built to be checked.
          <footer className="mt-3 text-[11px] not-italic text-[var(--tg-muted)]">&mdash; The Talent Graph promise</footer>
        </blockquote>
      </div>
    </section>
  );
}

/* ───────────────────────── final CTA + footer ───────────────────────── */

export function TgFooter() {
  return (
    <footer className="border-t border-[var(--tg-line)] bg-[var(--tg-bg2)] py-10">
      <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 sm:px-6 lg:grid-cols-3 lg:px-8">
        <div className="flex flex-col items-center gap-2 lg:items-start">
          <LogoMark size="h-12 w-12" />
          <div className="tg-heading text-sm font-bold uppercase tracking-[0.2em]">Talent Graph</div>
          <div className="text-[9px] tracking-[0.2em] text-[var(--tg-muted)]">DISCOVER &bull; VERIFY &bull; CONNECT</div>
        </div>

        <div className="text-center">
          <h2 className="tg-heading text-xl font-bold leading-snug">
            Your Next Opportunity<br />Could Be One Click Away.
          </h2>
          <p className="mt-2 text-xs text-[var(--tg-muted)]">Join athletes, coaches, scouts and clubs already on Talent Graph.</p>
          <Link href="/signup" className={`${btnFill} mt-5`}>
            Join Talent Graph <i className="fa-solid fa-arrow-right text-xs"></i>
          </Link>
        </div>

        <div className="flex flex-col items-center gap-4 lg:items-end">
          <div className="text-xs font-semibold">Follow Us</div>
          <div className="flex gap-4 text-lg text-white/80">
            <a href="https://www.instagram.com/_verve_vigor" target="_blank" rel="noopener noreferrer" aria-label="Instagram" className="hover:text-[var(--tg-teal)]"><i className="fa-brands fa-instagram"></i></a>
            <a href="https://www.linkedin.com" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn" className="hover:text-[var(--tg-teal)]"><i className="fa-brands fa-linkedin-in"></i></a>
            <a href="https://www.youtube.com" target="_blank" rel="noopener noreferrer" aria-label="YouTube" className="hover:text-[var(--tg-teal)]"><i className="fa-brands fa-youtube"></i></a>
            <a href="https://www.tiktok.com" target="_blank" rel="noopener noreferrer" aria-label="TikTok" className="hover:text-[var(--tg-teal)]"><i className="fa-brands fa-tiktok"></i></a>
          </div>
          <div className="flex gap-4 text-[11px] text-[var(--tg-muted)]">
            <Link href="/privacy-policy" className="hover:text-white">Privacy Policy</Link>
            <Link href="/terms-of-use" className="hover:text-white">Terms of Service</Link>
            <Link href="/support" className="hover:text-white">Contact</Link>
          </div>
        </div>
      </div>
      <p className="mx-auto mt-8 max-w-7xl px-4 text-center text-[10px] text-[var(--tg-muted)]">
        &copy; {new Date().getFullYear()} Talent Graph &middot; A Verve &amp; Vigor company
      </p>
    </footer>
  );
}

/* ───────────────────────── mobile bottom nav (unchanged items) ───────────────────────── */

export function TgMobileBottomNav() {
  const item =
    'flex min-h-[4.25rem] w-full flex-col items-center justify-center gap-1 text-white/60 transition-colors hover:text-white no-underline';
  return (
    <nav
      aria-label="Bottom navigation"
      className="fixed bottom-0 left-0 right-0 z-50 flex items-stretch justify-around border-t border-[var(--tg-line)] bg-[var(--tg-bg)] shadow-[0_-6px_14px_-6px_rgba(0,0,0,0.5)] md:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <a href="/#top" className="flex min-h-[4.25rem] w-full flex-col items-center justify-center gap-1 text-[var(--tg-teal)] no-underline">
        <i className="fa-solid fa-house text-base"></i>
        <span className="text-[9px] font-bold uppercase tracking-tight">Home</span>
      </a>
      <Link href="/feed" className={item}>
        <i className="fa-solid fa-newspaper text-base"></i>
        <span className="text-[9px] font-bold uppercase tracking-tight">Feed</span>
      </Link>
      <Link href="/athletes" className={item}>
        <i className="fa-solid fa-person-running text-base"></i>
        <span className="text-[9px] font-bold uppercase tracking-tight">Athletes</span>
      </Link>
      <a href="/#scouts" className={item}>
        <i className="fa-solid fa-compass text-base"></i>
        <span className="text-[9px] font-bold uppercase tracking-tight">Discovery</span>
      </a>
      <Link href="/support" className={item}>
        <i className="fa-solid fa-headset text-base"></i>
        <span className="text-[9px] font-bold uppercase tracking-tight">Support</span>
      </Link>
    </nav>
  );
}

/* ───────────────────────── page shell for sub-pages ───────────────────────── */

export function TgPageShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="tg-landing min-h-screen pb-[4.25rem] selection:bg-[var(--tg-teal)] selection:text-black md:pb-0">
      <TgHeader />
      <main id="top">{children}</main>
      <TgFooter />
      <TgMobileBottomNav />
      <LandingSupportBot />
    </div>
  );
}

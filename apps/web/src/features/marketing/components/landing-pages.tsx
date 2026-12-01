'use client';

import React from 'react';
import { Link } from 'wouter';
import { TgPageShell } from '@/features/marketing/components/landing-v2';

const btnFill =
  'inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[var(--tg-teal)] px-7 text-sm font-bold text-[#032a25] transition hover:brightness-110';
const btnOut =
  'inline-flex h-12 items-center justify-center gap-2 rounded-full border border-[var(--tg-teal)] px-7 text-sm font-semibold text-[var(--tg-teal)] transition hover:bg-[var(--tg-teal)]/10';

/** Photo layered over a gradient, so the section still looks right if the file is missing. */
const photo = (url: string, fallback: string, pos = 'center') => ({
  backgroundImage: `url(${url}), ${fallback}`,
  backgroundSize: 'cover',
  backgroundPosition: pos,
});

const Eyebrow = ({ children }: { children: React.ReactNode }) => (
  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--tg-teal)]">{children}</p>
);

const Ring = ({ icon, size = 'h-12 w-12' }: { icon: string; size?: string }) => (
  <span className={`flex ${size} shrink-0 items-center justify-center rounded-full border border-[var(--tg-teal)] bg-[var(--tg-teal)]/5 text-[var(--tg-teal)]`}>
    <i className={`fa-solid ${icon}`}></i>
  </span>
);

function IconRow({ items }: { items: { icon: string; label: string }[] }) {
  return (
    <div className="mt-8 grid grid-cols-2 gap-5 sm:grid-cols-4">
      {items.map((i) => (
        <div key={i.label} className="flex flex-col items-start gap-2">
          <Ring icon={i.icon} size="h-10 w-10" />
          <span className="text-xs font-medium leading-tight">{i.label}</span>
        </div>
      ))}
    </div>
  );
}

function PageHero({ eyebrow, children, text, extra }: { eyebrow: string; children: React.ReactNode; text: string; extra?: React.ReactNode }) {
  return (
    <section className="relative isolate overflow-hidden">
      <img src="/landing/hero.jpg" alt="" className="absolute inset-0 -z-20 h-full w-full object-cover object-[72%_18%]" fetchPriority="high" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[var(--tg-bg)] via-[var(--tg-bg)]/75 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 -z-10 h-24 bg-gradient-to-t from-[var(--tg-bg)] to-transparent" />
      <div className="mx-auto max-w-7xl px-4 pb-20 pt-16 sm:px-6 lg:min-h-[420px] lg:px-8 lg:pt-20">
        <div className="max-w-xl">
          <Eyebrow>{eyebrow}</Eyebrow>
          <h1 className="tg-heading mt-4 text-4xl font-bold leading-[1.1] tracking-tight sm:text-5xl">{children}</h1>
          <p className="mt-5 max-w-md text-[15px] leading-relaxed text-white/90">{text}</p>
          {extra}
        </div>
      </div>
    </section>
  );
}

const Sample = () => <span className="text-[8px] text-[var(--tg-muted)]">Sample data</span>;

/* ═════════════════════════════ ABOUT ═════════════════════════════ */

export function AboutContent() {
  const heard = [
    { who: 'From Athletes', icon: 'fa-person-running', by: 'Athlete', q: '“I’ve been training for years, but no one really knows what I can do. There’s no platform that shows my progress and connects me with real opportunities.”' },
    { who: 'From Coaches', icon: 'fa-clipboard-user', by: 'Coach', q: '“It’s hard to find verified talent. We waste time chasing profiles with no proof. We need a system that shows real data, not hype.”' },
    { who: 'From Clubs', icon: 'fa-building-columns', by: 'Club director', q: '“We want to invest in talent, but we need reliable information: verified profiles, match history, and real measurements.”' },
  ];
  const process = [
    { icon: 'fa-ear-listen', t: 'Listen', d: 'We started with real conversations — athletes, coaches, clubs and analysts.' },
    { icon: 'fa-magnifying-glass-chart', t: 'Analyze', d: 'We studied the challenges, workflows and needs across the sports ecosystem.' },
    { icon: 'fa-hammer', t: 'Build', d: 'We worked with experts and users to create a solution that fits.' },
    { icon: 'fa-arrows-rotate', t: 'Improve', d: 'We continue to listen, learn and evolve with our community.' },
  ];
  const movement = [
    { icon: 'fa-person-running', t: 'Athletes', d: 'Get seen. Get verified. Get opportunities.' },
    { icon: 'fa-clipboard-user', t: 'Coaches', d: 'Find real talent. Build stronger teams.' },
    { icon: 'fa-building-columns', t: 'Clubs & Academies', d: 'Discover, recruit and develop.' },
    { icon: 'fa-chart-line', t: 'Analysts', d: 'Data-driven insights for better decisions.' },
  ];
  return (
    <TgPageShell>
      <PageHero
        eyebrow="About Us"
        text="Talent Graph was born from a simple belief — that talent exists everywhere, but opportunity doesn’t. We’re building the technology and ecosystem to change that."
      >
        Real Talent Deserves
        <span className="block text-[var(--tg-teal)]">Real Opportunities.</span>
      </PageHero>

      {/* problem */}
      <section className="border-t border-[var(--tg-line)] bg-[var(--tg-bg2)] py-14">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_1.7fr] lg:px-8">
          <div>
            <Eyebrow>The Problem</Eyebrow>
            <h2 className="tg-heading mt-3 text-3xl font-bold leading-tight">Great talent was<br />being overlooked.</h2>
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-white/85">
              Clubs, coaches and scouts were struggling to find and verify real talent. Athletes were training hard, but
              had no reliable way to showcase their progress, get noticed, or access real opportunities. The system was
              fragmented, manual and full of uncertainty.
            </p>
            <p className="tg-script mt-6 -rotate-3 text-3xl text-[var(--tg-teal)]">So we listened.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {heard.map((h) => (
              <figure key={h.who} className="rounded-xl border border-[var(--tg-line)] bg-white/[0.03] p-5">
                <figcaption className="flex items-center gap-3">
                  <Ring icon={h.icon} size="h-11 w-11" />
                  <span className="text-xs font-semibold">{h.who}</span>
                </figcaption>
                <blockquote className="mt-4 text-[13px] leading-relaxed text-white/85">{h.q}</blockquote>
                <p className="mt-4 text-[11px] text-[var(--tg-teal)]">&ndash; {h.by}</p>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* solution */}
      <section className="border-t border-[var(--tg-line)] py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-[1fr_1.7fr]">
            <div>
              <Eyebrow>Our Solution</Eyebrow>
              <h2 className="tg-heading mt-3 text-3xl font-bold leading-tight">Built with Athletes,<br />Coaches, Clubs and Analysts.</h2>
              <p className="mt-5 max-w-sm text-sm leading-relaxed text-white/85">
                We didn’t just build Talent Graph in a boardroom — we built it with the people who use it. Through real
                conversations, interviews and hands-on collaboration with athletes, coaches, clubs and sports analysts,
                we shaped a platform that’s practical, intuitive and designed around real needs.
              </p>
              <Link href="/features" className={`${btnOut} mt-7`}>Our Features <i className="fa-solid fa-arrow-right text-xs"></i></Link>
            </div>
            <ol className="grid grid-cols-2 gap-6 sm:grid-cols-4">
              {process.map((p) => (
                <li key={p.t}>
                  <Ring icon={p.icon} size="h-14 w-14" />
                  <div className="mt-3 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider">
                    {p.t}<i className="fa-solid fa-chevron-right hidden text-[var(--tg-teal)] sm:block"></i>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[var(--tg-muted)]">{p.d}</p>
                </li>
              ))}
            </ol>
          </div>
          <div
            className="relative mt-10 flex h-56 items-end justify-end overflow-hidden rounded-2xl border border-[var(--tg-line)] sm:h-72 lg:mt-12 lg:ml-[36%]"
            style={photo('/landing/about-team.jpg', 'linear-gradient(135deg,#0c2a36,#1f4a45 60%,#0a2530)', 'center 30%')}
          >
            <div className="absolute inset-0 bg-gradient-to-l from-[var(--tg-bg)]/80 via-transparent to-transparent" />
            <p className="tg-script relative -rotate-6 p-6 text-right text-2xl leading-tight text-[var(--tg-teal)] sm:text-3xl">
              Real people.<br />Real input.<br />A better platform.
            </p>
          </div>
        </div>
      </section>

      {/* movement */}
      <section className="border-t border-[var(--tg-line)] bg-[var(--tg-bg2)] py-14">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_1.7fr] lg:px-8">
          <div>
            <Eyebrow>Built for a Bigger Purpose</Eyebrow>
            <h2 className="tg-heading mt-3 text-3xl font-bold leading-tight">More Than a Platform.<br /><span className="text-[var(--tg-teal)]">A Movement.</span></h2>
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-white/85">
              Talent Graph is part of a larger mission — to unlock human potential through technology, create fair
              opportunities and build a stronger, more connected sports ecosystem, starting in Africa and expanding globally.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-6 sm:grid-cols-4 sm:divide-x sm:divide-[var(--tg-line)]">
            {movement.map((m, i) => (
              <div key={m.t} className={`flex flex-col items-start gap-3 ${i ? 'sm:pl-5' : ''}`}>
                <Ring icon={m.icon} size="h-14 w-14" />
                <div className="text-sm font-semibold">{m.t}</div>
                <p className="text-xs leading-relaxed text-[var(--tg-muted)]">{m.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* vision */}
      <section
        className="relative isolate border-t border-[var(--tg-line)] py-20"
        style={photo('/landing/about-vision.jpg', 'linear-gradient(180deg,#0b2433 0%,#3a3a3a 45%,#c8742f 78%,#06141c 100%)', 'center 60%')}
      >
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[var(--tg-bg)] via-[var(--tg-bg)]/70 to-transparent" />
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_1fr] lg:px-8">
          <div>
            <Eyebrow>Our Vision</Eyebrow>
            <h2 className="tg-heading mt-3 text-3xl font-bold leading-tight">A World Where Every<br />Athlete <span className="text-[var(--tg-teal)]">Has a Fair Chance.</span></h2>
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-white/85">
              We’re not just building a platform. We’re building a future where talent is seen, verified and given the
              opportunity to thrive — no matter where you come from.
            </p>
          </div>
          <div className="flex flex-col items-start gap-2 lg:items-center">
            <img src="/icons/logo-transparent.png" alt="Talent Graph Logo" className="h-16 w-16 rounded-2xl bg-black object-contain p-1" />
            <div className="tg-heading text-sm font-bold uppercase tracking-[0.2em]">Talent Graph</div>
            <p className="tg-script -rotate-6 text-3xl leading-tight text-[var(--tg-teal)]">Verified Talent.<br />Real Opportunity.</p>
          </div>
        </div>
      </section>
    </TgPageShell>
  );
}

/* ═════════════════════════════ FEATURES ═════════════════════════════ */

function FeatureBlock({ n, title, tag, text, items, children, flip = false }: {
  n: string; title: React.ReactNode; tag: string; text: string;
  items: { icon: string; label: string }[]; children: React.ReactNode; flip?: boolean;
}) {
  return (
    <section id={`f${n}`} className="scroll-mt-20 border-t border-[var(--tg-line)] py-14 first-of-type:border-t-0">
      <div className={`mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-2 lg:px-8`}>
        <div className={flip ? 'lg:order-2' : ''}>
          <div className="tg-heading text-3xl font-bold text-[var(--tg-teal)]">{n}</div>
          <h2 className="tg-heading mt-2 text-3xl font-bold leading-tight">{title}</h2>
          <p className="mt-3 text-base font-medium">{tag}</p>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-white/85">{text}</p>
          <IconRow items={items} />
        </div>
        <div className={flip ? 'lg:order-1' : ''}>{children}</div>
      </div>
    </section>
  );
}

const Face = ({ cls = 'h-10 w-10', pos = '78% 22%' }: { cls?: string; pos?: string }) => (
  <img src="/landing/hero.jpg" alt="" className={`${cls} shrink-0 rounded-full object-cover`} style={{ objectPosition: pos }} />
);

const KPI = ({ v, l }: { v: string; l: string }) => (
  <div className="rounded-lg border border-[var(--tg-line)] bg-white/[0.04] py-3 text-center">
    <div className="tg-heading text-lg font-bold">{v}</div>
    <div className="text-[9px] text-[var(--tg-muted)]">{l}</div>
  </div>
);

export function FeaturesContent() {
  return (
    <TgPageShell>
      <PageHero
        eyebrow="Features"
        text="Talent Graph brings together the tools, data and community that help athletes grow, coaches make better decisions, and clubs find real talent — all in one place."
        extra={
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/signup" className={btnFill}>Join Talent Graph <i className="fa-solid fa-arrow-right text-xs"></i></Link>
            <a href="#f01" className={btnOut}><i className="fa-solid fa-circle-play"></i> Explore the Platform</a>
          </div>
        }
      >
        Everything You Need.
        <span className="block text-[var(--tg-teal)]">In One Platform.</span>
      </PageHero>

      {/* 01 */}
      <FeatureBlock
        n="01"
        title={<>Verified Athlete<br />Profiles</>}
        tag="Real identity. Real data. Real potential."
        text="Athletes get verified profiles with identity checks, performance data, match history and more — giving clubs and scouts confidence in every opportunity."
        items={[
          { icon: 'fa-shield-halved', label: 'Identity Verification' },
          { icon: 'fa-chart-simple', label: 'Performance Stats' },
          { icon: 'fa-clock-rotate-left', label: 'Match History' },
          { icon: 'fa-video', label: 'Video Evidence' },
        ]}
      >
        <div className="flex items-end justify-center gap-3 lg:justify-end" aria-label="Sample athlete dashboard">
          <div className="grid w-full max-w-md grid-cols-[84px_1fr] overflow-hidden rounded-xl border border-[var(--tg-line)] bg-gradient-to-br from-[#0c2a36] to-[#071b24]">
            <div className="space-y-2 border-r border-[var(--tg-line)] p-3 text-[8px] text-[var(--tg-muted)]">
              {['Dashboard', 'Profile', 'Performance', 'Matches', 'Opportunities', 'Messages', 'Settings'].map((m, i) => (
                <div key={m} className={`rounded px-1.5 py-1 ${i === 0 ? 'bg-[var(--tg-teal)]/15 text-[var(--tg-teal)]' : ''}`}>{m}</div>
              ))}
            </div>
            <div className="p-4">
              <div className="flex items-center gap-3">
                <Face cls="h-12 w-12" />
                <div>
                  <div className="flex items-center gap-2 text-sm font-bold">Daniel Otieno <span className="rounded-full border border-[var(--tg-teal)] px-1.5 text-[7px] text-[var(--tg-teal)]">Verified</span></div>
                  <div className="text-[9px] text-[var(--tg-muted)]">Forward | 18 years | Kenya</div>
                </div>
              </div>
              <div className="mt-3 text-[9px] font-semibold">Overview</div>
              <div className="mt-2 grid grid-cols-4 gap-1.5">
                <KPI v="12" l="Matches" /><KPI v="8" l="Goals" /><KPI v="3" l="Assists" /><KPI v="7.6" l="Avg Rating" />
              </div>
              <div className="mt-3 text-[9px] font-semibold">Recent Activity</div>
              <div className="mt-1.5 space-y-1.5 text-[9px]">
                <div className="flex justify-between rounded bg-white/[0.04] px-2 py-1.5"><span>Match vs KCB FC</span><span className="text-[var(--tg-muted)]">12 Oct 2025</span></div>
                <div className="flex justify-between rounded bg-white/[0.04] px-2 py-1.5"><span>Training Session</span><span className="text-[var(--tg-muted)]">10 Oct 2025</span></div>
              </div>
              <div className="mt-2 text-right"><Sample /></div>
            </div>
          </div>
          <div className="hidden w-36 shrink-0 rounded-[26px] border-[3px] border-[#1d3c48] bg-[#06161e] p-3 text-center shadow-[0_0_30px_rgba(45,226,195,0.25)] sm:block">
            <img src="/landing/hero.jpg" alt="" className="h-24 w-full rounded-xl object-cover" style={{ objectPosition: '78% 20%' }} />
            <div className="mt-2 text-[10px] font-bold">Daniel Otieno</div>
            <div className="text-[8px] text-[var(--tg-teal)]">Verified Athlete</div>
            <div className="mt-2 flex justify-between text-[8px]"><span>Profile Strength</span><span>100%</span></div>
            <div className="mt-1 h-1 rounded bg-white/10"><div className="h-1 w-full rounded bg-[var(--tg-teal)]"></div></div>
            <div className="mt-3 grid grid-cols-3 gap-1 text-[7px] text-[var(--tg-muted)]">
              {['Identity', 'Performance', 'Matches'].map((m) => <div key={m} className="rounded border border-[var(--tg-line)] py-1.5">{m}</div>)}
            </div>
          </div>
        </div>
      </FeatureBlock>

      {/* 02 */}
      <div className="bg-[var(--tg-bg2)]">
        <FeatureBlock
          n="02"
          flip
          title={<>Talent Discovery &amp;<br />Recruitment</>}
          tag="Find the right talent. Faster."
          text="Use advanced filters, verified data and real-time performance insights to discover and connect with athletes who fit your needs."
          items={[
            { icon: 'fa-filter', label: 'Advanced Filters' },
            { icon: 'fa-table-columns', label: 'Comparison Tools' },
            { icon: 'fa-bookmark', label: 'Shortlists' },
            { icon: 'fa-phone', label: 'Direct Contact' },
          ]}
        >
          <div className="mx-auto max-w-lg" aria-label="Sample scouting dashboard">
            <div className="rounded-t-xl border-4 border-b-0 border-[#1d3c48] bg-gradient-to-br from-[#0c2a36] to-[#071b24] p-3">
              <div className="mb-2 flex gap-2 text-[8px] text-[var(--tg-muted)]">
                {['Position', 'Age', 'Country', 'More Filters'].map((f) => <span key={f} className="rounded border border-[var(--tg-line)] px-2 py-1">{f} ▾</span>)}
              </div>
              {[['Daniel Otieno', 'Forward', '18', '7.6', '78% 22%'], ['Kevin Mwangi', 'Midfielder', '19', '7.2', '30% 60%'], ['Brian Okello', 'Defender', '17', '6.9', '60% 80%'], ['Samuel Njoroge', 'Forward', '20', '7.8', '90% 40%']].map(([n, p, a, r, pos]) => (
                <div key={n} className="flex items-center gap-3 border-t border-[var(--tg-line)] py-2 text-[9px]">
                  <Face cls="h-6 w-6" pos={pos} />
                  <span className="w-24 font-medium">{n}</span><span className="w-16 text-[var(--tg-muted)]">{p}</span><span className="w-6 text-[var(--tg-muted)]">{a}</span><span className="w-6">{r}</span>
                  <span className="ml-auto rounded border border-[var(--tg-teal)] px-2 py-0.5 text-[8px] text-[var(--tg-teal)]">View</span>
                </div>
              ))}
              <div className="pt-1 text-right"><Sample /></div>
            </div>
            <div className="mx-auto h-2 w-[108%] -translate-x-[4%] rounded-b-xl bg-gradient-to-b from-[#2a4a56] to-[#12303b]"></div>
          </div>
        </FeatureBlock>
      </div>

      {/* 03 */}
      <FeatureBlock
        n="03"
        title={<>Real-Time Match Data<br />&amp; Analytics</>}
        tag="Performance you can trust."
        text="Access live match data, player statistics and detailed analytics to make informed decisions — whether you’re recruiting, scouting or managing a team."
        items={[
          { icon: 'fa-tower-broadcast', label: 'Live Match Updates' },
          { icon: 'fa-chart-column', label: 'Player Statistics' },
          { icon: 'fa-chess-board', label: 'Tactical Insights' },
          { icon: 'fa-arrow-trend-up', label: 'Performance Trends' },
        ]}
      >
        <div
          className="relative min-h-[360px] overflow-hidden rounded-2xl border border-[var(--tg-line)]"
          style={photo('/landing/feature-action.jpg', 'radial-gradient(circle at 30% 40%,#1f4a45,#0a2530 70%)', 'center')}
          aria-label="Sample live match analytics"
        >
          <div className="absolute inset-0 bg-gradient-to-l from-[var(--tg-bg)]/60 to-transparent" />
          <div className="relative ml-auto flex max-w-[15rem] flex-col gap-3 p-4">
            <div className="rounded-xl border border-[var(--tg-line)] bg-[#061921]/85 p-3 backdrop-blur">
              <div className="text-[10px] font-semibold">Live Match</div>
              <div className="mt-2 flex items-center justify-around"><i className="fa-solid fa-shield text-[var(--tg-muted)]"></i><div className="text-center"><div className="tg-heading text-lg font-bold">2 - 1</div><div className="text-[8px] text-[var(--tg-muted)]">67:24</div></div><i className="fa-solid fa-shield text-[var(--tg-teal)]"></i></div>
            </div>
            <div className="rounded-xl border border-[var(--tg-line)] bg-[#061921]/85 p-3 text-[10px] backdrop-blur">
              <div className="font-semibold">Player Stats</div>
              {[['Distance (km)', '8.4'], ['Top Speed (km/h)', '32.6'], ['Pass Accuracy', '87%'], ['Shots on Target', '4']].map(([k, v]) => (
                <div key={k} className="mt-1.5 flex justify-between text-[var(--tg-muted)]"><span>{k}</span><b className="text-white">{v}</b></div>
              ))}
            </div>
            <div className="rounded-xl border border-[var(--tg-line)] bg-[#061921]/85 p-3 backdrop-blur">
              <div className="text-[10px] font-semibold">Heat Map</div>
              <div className="mt-2 h-16 rounded-md" style={{ background: 'radial-gradient(circle at 60% 45%,#ff5a3c 0,#f2c230 18%,#2de2c3 40%,#0f4a3a 75%)' }}></div>
            </div>
            <div className="text-right"><Sample /></div>
          </div>
        </div>
      </FeatureBlock>

      {/* 04 */}
      <div className="bg-[var(--tg-bg2)]">
        <FeatureBlock
          n="04"
          flip
          title={<>Sports Feed &amp; Community</>}
          tag="Stay informed. Stay connected."
          text="Get the latest sports news, match updates and community content. Follow your favorite teams, athletes and creators, and be part of a growing sports community."
          items={[
            { icon: 'fa-newspaper', label: 'Latest News' },
            { icon: 'fa-futbol', label: 'Match Updates' },
            { icon: 'fa-circle-play', label: 'Creator Content' },
            { icon: 'fa-users', label: 'Community' },
          ]}
        >
          <div className="flex items-center justify-center gap-3" aria-label="Sample sports feed">
            <div className="hidden h-72 w-28 rounded-3xl border-[3px] border-[#1d3c48] bg-[#06161e] opacity-60 sm:block"></div>
            <div className="h-80 w-48 rounded-[28px] border-[3px] border-[#1d3c48] bg-[#06161e] p-3 shadow-[0_0_30px_rgba(45,226,195,0.25)]">
              <div className="flex gap-3 text-[8px]"><b className="border-b border-[var(--tg-teal)] pb-0.5 text-[var(--tg-teal)]">Following</b><span>For You</span><span>Trending</span></div>
              <img src="/landing/coach.jpg" alt="" className="mt-3 h-24 w-full rounded-lg object-cover" />
              <div className="mt-2 text-[10px] font-semibold leading-tight">Kenyan U20s shine in regional qualifiers</div>
              <div className="mt-1 text-[8px] text-[var(--tg-muted)]">Football · 2h ago</div>
              <div className="mt-3 rounded-lg bg-white/[0.04] p-2 text-[8px] text-[var(--tg-muted)]">Sample feed content</div>
            </div>
            <div className="hidden h-72 w-28 rounded-3xl border-[3px] border-[#1d3c48] bg-[#06161e] opacity-60 sm:block"></div>
          </div>
        </FeatureBlock>
      </div>
    </TgPageShell>
  );
}

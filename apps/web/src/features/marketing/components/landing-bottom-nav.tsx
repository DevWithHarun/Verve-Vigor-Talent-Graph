'use client';

import { Link } from 'wouter';

export function LandingBottomNav() {
  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-50 flex items-stretch justify-around border-t border-[var(--border-color)] bg-[var(--background-color)] shadow-[0_-6px_14px_-6px_rgba(11,18,32,0.15)] md:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      aria-label="Primary mobile navigation"
    >
      <a href="#top" className="flex min-h-[4.25rem] w-full flex-col items-center justify-center gap-1 text-[var(--secondary-color)] no-underline">
        <i className="fa-solid fa-house text-base"></i>
        <span className="text-[9px] font-bold uppercase tracking-tight">Home</span>
      </a>
      <Link href="/feed" className="flex min-h-[4.25rem] w-full flex-col items-center justify-center gap-1 text-[var(--text-muted)] transition-colors hover:text-[var(--text-color)] no-underline">
        <i className="fa-solid fa-newspaper text-base"></i>
        <span className="text-[9px] font-bold uppercase tracking-tight">Feed</span>
      </Link>
      <Link href="/athletes" className="flex min-h-[4.25rem] w-full flex-col items-center justify-center gap-1 text-[var(--text-muted)] transition-colors hover:text-[var(--text-color)] no-underline">
        <i className="fa-solid fa-person-running text-base"></i>
        <span className="text-[9px] font-bold uppercase tracking-tight">Athletes</span>
      </Link>
      <a href="#scouts" className="flex min-h-[4.25rem] w-full flex-col items-center justify-center gap-1 text-[var(--text-muted)] transition-colors hover:text-[var(--text-color)] no-underline">
        <i className="fa-solid fa-compass text-base"></i>
        <span className="text-[9px] font-bold uppercase tracking-tight">Discovery</span>
      </a>
      <Link href="/support" className="flex min-h-[4.25rem] w-full flex-col items-center justify-center gap-1 text-[var(--text-muted)] transition-colors hover:text-[var(--text-color)] no-underline">
        <i className="fa-solid fa-headset text-base"></i>
        <span className="text-[9px] font-bold uppercase tracking-tight">Support</span>
      </Link>
    </nav>
  );
}

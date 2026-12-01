'use client';

import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'wouter';

interface LandingHeaderProps {
  onOpenAuth?: () => void;
}

export function Header(props: LandingHeaderProps) {
  return <LandingHeader {...props} />;
}

export function LandingHeader({ onOpenAuth }: LandingHeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const closeMobileMenu = () => setMobileMenuOpen(false);

  return (
    <header className="tg-header">
      <div className="tg-wrap tg-header-inner">
        <a href="#top" className="tg-brand" onClick={closeMobileMenu}>
          <img src="/icons/logo-transparent.png" alt="Talent Graph" />
          <span className="tg-brand-name">TALENT <b>GRAPH</b></span>
        </a>

        <nav className="tg-desktop-nav" aria-label="Main navigation">
          <a href="#top">Home</a>
          <a href="#athletes">For Athletes</a>
          <a href="#scouts">For Coaches &amp; Scouts</a>
          <a href="#clubs">For Clubs &amp; Academies</a>
          <a href="#how">Features</a>
          <a href="#about">About</a>
        </nav>

        <Link href="/signup" className="tg-header-join">Join Talent Graph <span aria-hidden="true">↗</span></Link>

        <button
          type="button"
          className="tg-menu-toggle"
          onClick={() => setMobileMenuOpen(open => !open)}
          aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={mobileMenuOpen}
          aria-controls="tg-mobile-menu"
        >
          {mobileMenuOpen ? <X size={21} /> : <Menu size={21} />}
        </button>
      </div>

      {mobileMenuOpen && (
        <div className="tg-mobile-menu" id="tg-mobile-menu">
          <nav aria-label="Mobile navigation">
            <a href="#top" onClick={closeMobileMenu}>Home</a>
            <a href="#athletes" onClick={closeMobileMenu}>For Athletes</a>
            <a href="#scouts" onClick={closeMobileMenu}>For Coaches &amp; Scouts</a>
            <a href="#clubs" onClick={closeMobileMenu}>For Clubs &amp; Academies</a>
            <a href="#how" onClick={closeMobileMenu}>Features</a>
            <a href="#about" onClick={closeMobileMenu}>About</a>
            <Link href="/login" onClick={closeMobileMenu}>Log In</Link>
            <Link href="/signup" onClick={() => { closeMobileMenu(); onOpenAuth?.(); }}>Join Talent Graph</Link>
          </nav>
        </div>
      )}
    </header>
  );
}

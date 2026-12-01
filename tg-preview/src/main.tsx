import React from 'react';
import { createRoot } from 'react-dom/client';
import { Route, Switch, Link, useLocation } from 'wouter';
import './index.css';
import { LandingPage } from '@/app/landing-page';
import { AboutContent, FeaturesContent } from '@/components/landing/landing-pages';

function Placeholder() {
  const [name] = useLocation();
  return (
    <div style={{ minHeight: '100vh', background: '#06141c', color: '#fff', display: 'grid', placeItems: 'center', fontFamily: 'Inter, sans-serif', textAlign: 'center' }}>
      <div>
        <p style={{ opacity: 0.7 }}>“{name}” is a page in the full app, not part of this preview.</p>
        <Link href="/" style={{ color: '#2de2c3' }}>← Back to landing</Link>
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <Switch>
    <Route path="/" component={LandingPage} />
    <Route path="/about" component={AboutContent} />
    <Route path="/features" component={FeaturesContent} />
    <Route component={Placeholder} />
  </Switch>,
);

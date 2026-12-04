/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Upload in — public marketing landing page (slim).
 *
 * Minimal by design: Nav, Hero, Workflow (4 steps), Final CTA, Footer.
 * No fake stats, no fake testimonials, no showcase mockups.
 *
 * Built with:
 * - Pure CSS animations (no Framer Motion)
 * - IntersectionObserver for scroll-triggered fade-in
 * - Existing Neo Brutalism design tokens from src/index.css
 * - Lazy-loaded from src/App.tsx so the marketing page does NOT pull in
 *   the dashboard's heavy deps (motion, recharts, googleapis, @google/genai).
 */

import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Upload,
  Wand2,
  CalendarClock,
  Send,
  Play,
  Zap,
} from 'lucide-react';
import Logo from './components/Logo';
import Tag from './components/Tag';
import PlatformIcon, { PLATFORM_LABELS } from './components/PlatformIcon';
import { setBootProgress, hideBootSplash } from '../lib/bootSplash';
import type { Platform } from '../types';

const APP_HREF = '/app';



// ─── IntersectionObserver hook for fade-in on scroll ──────────────────
function useFadeOnScroll() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return ref;
}

/** Wrapper that applies fade-section class + observer */
function FadeSection({
  children,
  className = '',
  id,
}: {
  children: React.ReactNode;
  className?: string;
  id?: string;
}) {
  const ref = useFadeOnScroll();
  return (
    <div ref={ref} id={id} className={`fade-section ${className}`}>
      {children}
    </div>
  );
}



// ─── Page composition ─────────────────────────────────────────────────
export default function Landing() {
  // Boot splash (batch 3): the lazy Landing chunk arrived and the page
  // mounted — the landing is really ready, so the splash can go.
  useEffect(() => {
    setBootProgress(100);
    hideBootSplash();
  }, []);

  return (
    <div className="min-h-screen bg-neo-bg text-neo-text font-sans antialiased">
      <Nav />
      <main>
        <Hero />
        <Workflow />
        <FinalCTA />
      </main>
      <Footer />
    </div>
  );
}



// ─── Section primitive ────────────────────────────────────────────────
function Section({
  children,
  className = '',
  id,
}: {
  children: React.ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section className={`relative px-5 md:px-8 py-16 md:py-20 ${className}`}>
      <div className="max-w-7xl mx-auto relative">{children}</div>
    </section>
  );
}



// ─── 1. Nav ───────────────────────────────────────────────────────────
function Nav() {
  return (
    <header className="sticky top-0 z-50 bg-neo-bg/85 backdrop-blur-md border-b-3 border-neo-border">
      <div className="max-w-7xl mx-auto px-5 md:px-8 h-16 md:h-18 flex items-center justify-between gap-4">
        <Link to="/" aria-label="Upload in — home" className="touch-feedback">
          <Logo size="md" />
        </Link>

        <nav aria-label="Primary" className="hidden md:flex items-center gap-7 text-sm font-bold text-neo-text/75">
          <a href="#workflow" className="hover:text-neo-text transition-colors">How it works</a>
        </nav>

        <Link
          to={APP_HREF}
          className="btn-primary cta-glow press-scale inline-flex items-center gap-1.5 text-xs md:text-sm"
        >
          <Zap size={14} className="fill-neo-text" strokeWidth={2.5} />
          <span>Open the app</span>
        </Link>
      </div>
    </header>
  );
}



// ─── 2. Hero ──────────────────────────────────────────────────────────
function Hero() {
  return (
    <section className="relative overflow-hidden border-b-3 border-neo-border">
      {/* Ambient texture */}
      <div className="absolute inset-0 ambient-dot-grid pointer-events-none opacity-70" aria-hidden />

      <div className="max-w-7xl mx-auto px-5 md:px-8 pt-16 md:pt-20 lg:pt-24 pb-16 md:pb-20 relative">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left — copy */}
          <div className="lg:col-span-7 landing-rise">
            <h1
              className="font-black tracking-tight text-neo-text leading-[0.95] text-5xl sm:text-6xl md:text-7xl lg:text-8xl"
              style={{ letterSpacing: '-0.04em' }}
            >
              Upload <span className="relative inline-block">once<span className="absolute left-0 right-0 -bottom-1 md:-bottom-2 h-3 md:h-4 bg-brand-yellow/70 -z-10 rounded-sm" aria-hidden /></span>.
              <br />
              Post <span className="text-brand-purple">everywhere</span>.
              <br />
              <span className="italic">Effortless</span>.
            </h1>

            <p className="mt-7 text-lg md:text-xl text-neo-text/75 font-medium max-w-xl leading-relaxed">
              One upload sends your clip to TikTok, YouTube Shorts, Instagram Reels, and Facebook Reels.
            </p>

            <div className="mt-9">
              <Link
                to={APP_HREF}
                className="btn-primary cta-glow press-scale inline-flex items-center justify-center gap-2 text-base px-6 py-3.5"
              >
                Open the app
                <ArrowRight size={18} strokeWidth={2.5} />
              </Link>
            </div>
          </div>

          {/* Right — small dashboard preview */}
          <div className="lg:col-span-5 relative landing-rise" style={{ animationDelay: '120ms' }}>
            <HeroPreview />
          </div>
        </div>
      </div>
    </section>
  );
}



/** Small dashboard preview — pure HTML/CSS, no screenshot, no fake numbers. */
function HeroPreview() {
  return (
    <div
      className="relative bg-neo-surface border-3 border-neo-border rounded-2xl overflow-hidden"
      style={{ boxShadow: '8px 8px 0px 0px #1a1a1a', transform: 'rotate(-1.5deg)' }}
    >
      {/* Browser-frame top bar */}
      <div className="flex items-center gap-2 px-4 py-3 border-b-3 border-neo-border bg-neo-bg">
        <span className="w-3 h-3 rounded-full bg-brand-pink border-2 border-neo-border" />
        <span className="w-3 h-3 rounded-full bg-brand-yellow border-2 border-neo-border" />
        <span className="w-3 h-3 rounded-full bg-brand-lime border-2 border-neo-border" />
        <div className="ml-3 px-3 py-1 bg-neo-surface border-2 border-neo-border rounded-md font-mono text-[10px] font-bold tracking-wider">
          upload.in/app
        </div>
      </div>

      <div className="p-4 md:p-5 space-y-3">
        {/* Header row */}
        <div>
          <p className="font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-neo-text/55">Today</p>
          <h3 className="font-black text-lg md:text-xl text-neo-text leading-tight">Distribution Queue</h3>
        </div>

        {/* Queue items */}
        <div className="space-y-2">
          <QueueRow title="Morning routine hook" status="live" platforms={['tiktok', 'instagram']} />
          <QueueRow title="3 things I stopped doing" status="scheduled" platforms={['youtube', 'tiktok', 'instagram', 'facebook_reels']} />
        </div>
      </div>
    </div>
  );
}

function QueueRow({ title, status, platforms }: { title: string; status: 'live' | 'scheduled' | 'draft'; platforms: Platform[] }) {
  const statusStyle = {
    live:      { bg: 'bg-brand-orange',    label: 'LIVE',      pulse: true },
    scheduled: { bg: 'bg-brand-cyan/30',   label: 'SCHEDULED', pulse: false },
    draft:     { bg: 'bg-neo-bg',          label: 'DRAFT',     pulse: false },
  }[status];
  return (
    <div className="flex items-center gap-3 p-2.5 border-2 border-neo-border rounded-lg bg-neo-bg">
      <div className="w-9 h-9 rounded-md bg-brand-yellow/40 border-2 border-neo-border flex items-center justify-center shrink-0">
        <Play size={12} strokeWidth={3} className="fill-neo-text" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-bold text-xs text-neo-text truncate leading-tight">{title}</p>
        <div className="mt-1 flex items-center gap-1">
          {platforms.map((p) => (
            <span key={p} className="w-4 h-4 rounded-sm bg-neo-surface border border-neo-border flex items-center justify-center" aria-label={PLATFORM_LABELS[p]}>
              <PlatformIcon name={p} size={10} colored />
            </span>
          ))}
        </div>
      </div>
      <span className={`flex items-center gap-1.5 px-2 py-1 ${statusStyle.bg} border-2 border-neo-border rounded-md font-mono text-[8px] font-bold tracking-[0.15em] shrink-0`}>
        {statusStyle.pulse && <span className="w-1.5 h-1.5 rounded-full bg-neo-text animate-pulse" />}
        {statusStyle.label}
      </span>
    </div>
  );
}



// ─── 3. Workflow ──────────────────────────────────────────────────────
function Workflow() {
  const steps = [
    { n: '01', tint: 'bg-brand-yellow', icon: <Upload size={22} strokeWidth={2.5} />,        title: 'Upload your clip',   body: 'Drop your video. Formats handled for you.' },
    { n: '02', tint: 'bg-brand-pink',   icon: <Wand2 size={22} strokeWidth={2.5} />,         title: 'Set your captions',  body: 'Write once, or tweak per platform.' },
    { n: '03', tint: 'bg-brand-cyan',   icon: <CalendarClock size={22} strokeWidth={2.5} />, title: 'Schedule the drop',  body: 'Pick a time, or take the suggested window.' },
    { n: '04', tint: 'bg-brand-lime',   icon: <Send size={22} strokeWidth={2.5} />,          title: 'Publish everywhere', body: 'One click sends it to all four platforms.' },
  ];
  return (
    <Section id="workflow">
      <FadeSection>
        <Tag variant="purple">[ How it works ]</Tag>
        <h2
          className="mt-6 font-black tracking-tight text-neo-text text-4xl md:text-5xl leading-[1.05]"
          style={{ letterSpacing: '-0.025em' }}
        >
          Four steps. <span className="text-brand-purple">One workflow.</span>
        </h2>
      </FadeSection>

      <div className="mt-10 md:mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 md:gap-6">
        {steps.map((s) => (
          <FadeSection key={s.n}>
            <div
              className="hover-lift relative bg-neo-surface border-3 border-neo-border rounded-xl p-5 md:p-6 h-full"
              style={{ boxShadow: '4px 4px 0px 0px #1a1a1a' }}
            >
              <div className="flex items-start justify-between">
                <span className={`inline-flex w-12 h-12 ${s.tint} border-3 border-neo-border rounded-lg items-center justify-center`} style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}>
                  {s.icon}
                </span>
                <span className="font-mono text-3xl md:text-4xl font-bold text-neo-text/15 leading-none">{s.n}</span>
              </div>
              <h3 className="mt-5 text-xl font-black tracking-tight text-neo-text">{s.title}</h3>
              <p className="mt-2 text-sm text-neo-text/70 font-medium leading-relaxed">{s.body}</p>
            </div>
          </FadeSection>
        ))}
      </div>
    </Section>
  );
}



// ─── 4. Final CTA ─────────────────────────────────────────────────────
function FinalCTA() {
  return (
    <section className="relative bg-brand-yellow border-t-3 border-neo-border overflow-hidden">
      <div className="absolute inset-0 ambient-dot-grid pointer-events-none opacity-50" aria-hidden />

      <FadeSection className="relative max-w-7xl mx-auto px-5 md:px-8 py-16 md:py-20 text-center">
        <h2
          className="font-black tracking-tight text-neo-text text-4xl sm:text-5xl md:text-6xl leading-[0.95]"
          style={{ letterSpacing: '-0.04em' }}
        >
          Stop uploading.<br />
          Start <span className="italic">Upload in.</span>
        </h2>
        <div className="mt-8">
          <Link
            to={APP_HREF}
            className="btn-neo press-scale inline-flex items-center justify-center gap-2 text-base px-7 py-4 bg-neo-text !text-neo-bg !border-neo-border"
            style={{ boxShadow: '4px 4px 0px 0px #fb923c' }}
          >
            <Zap size={18} strokeWidth={2.5} />
            Open the app
            <ArrowRight size={18} strokeWidth={2.5} />
          </Link>
        </div>
      </FadeSection>
    </section>
  );
}



// ─── 5. Footer ────────────────────────────────────────────────────────
function Footer() {
  return (
    <footer className="border-t-3 border-neo-border bg-neo-surface">
      <div className="max-w-7xl mx-auto px-5 md:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-neo-text/55">
          &copy; {new Date().getFullYear()} Upload in &bull; Built for creators
        </p>
        <div className="flex items-center gap-6 text-sm font-bold text-neo-text/75">
          <Link to="/terms" className="hover:text-neo-text transition-colors">Terms</Link>
          <Link to="/privacy" className="hover:text-neo-text transition-colors">Privacy</Link>
          <Link to="/docs" className="hover:text-neo-text transition-colors">Docs</Link>
        </div>
      </div>
    </footer>
  );
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Upload in — public marketing landing page.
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
  Sparkles,
  Wand2,
  CalendarClock,
  Send,
  Layers,
  TrendingUp,
  LineChart,
  Bot,
  Link2,
  Zap,
  Flame,
  Target,
  Hash,
  CheckCircle2,
  Clock,
  Play,
  Plus,
  Eye,
  Heart,
  Quote,
  Github,
  Twitter,
  Star,
} from 'lucide-react';
import Logo from './components/Logo';
import Tag from './components/Tag';
import PlatformIcon, { PLATFORM_LABELS } from './components/PlatformIcon';
import type { Platform } from '../types';

const APP_HREF = '/app';
const ALL_PLATFORMS: Platform[] = ['tiktok', 'youtube', 'instagram', 'facebook_reels'];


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
  return (
    <div className="min-h-screen bg-neo-bg text-neo-text font-sans antialiased">
      <Nav />
      <main>
        <Hero />
        <PlatformMarquee />
        <Workflow />
        <Features />
        <DashboardShowcase />
        <Publish />
        <Trends />
        <Automation />
        <Testimonials />
        <FinalCTA />
      </main>
      <Footer />
    </div>
  );
}

// ─── Section primitives ───────────────────────────────────────────────
function Section({
  children,
  className = '',
  id,
  bleed = false,
}: {
  children: React.ReactNode;
  className?: string;
  id?: string;
  bleed?: boolean;
}) {
  return (
    <section className={`relative ${bleed ? '' : 'px-5 md:px-8'} py-20 md:py-28 ${className}`}>
      {!bleed ? <div className="max-w-7xl mx-auto relative">{children}</div> : children}
    </section>
  );
}

function SectionEyebrow({ children, variant = 'default' as const }: { children: React.ReactNode; variant?: 'default' | 'yellow' | 'pink' | 'purple' | 'cyan' | 'lime' | 'orange' }) {
  return (
    <div className="mb-6 md:mb-8">
      <Tag variant={variant}>{children}</Tag>
    </div>
  );
}

function SectionTitle({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <h2
      className={`font-black tracking-tight text-neo-text text-4xl md:text-5xl lg:text-6xl leading-[1.05] ${className}`}
      style={{ letterSpacing: '-0.025em' }}
    >
      {children}
    </h2>
  );
}

function SectionSub({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={`mt-5 text-lg md:text-xl text-neo-text/70 font-medium max-w-2xl leading-relaxed ${className}`}>
      {children}
    </p>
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
          <a href="#workflow" className="hover:text-neo-text transition-colors">Workflow</a>
          <a href="#features" className="hover:text-neo-text transition-colors">Features</a>
          <a href="#dashboard" className="hover:text-neo-text transition-colors">Dashboard</a>
          <a href="#trends" className="hover:text-neo-text transition-colors">Trends</a>
        </nav>

        <div className="flex items-center gap-2 md:gap-3">
          <Link
            to={APP_HREF}
            className="hidden sm:inline-flex btn-neo press-scale text-xs md:text-sm"
          >
            Sign in
          </Link>
          <Link
            to={APP_HREF}
            className="btn-primary cta-glow press-scale inline-flex items-center gap-1.5 text-xs md:text-sm"
          >
            <Zap size={14} className="fill-neo-text" strokeWidth={2.5} />
            <span>Try the demo</span>
          </Link>
        </div>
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
      {/* Decorative rotated blocks */}
      <div
        className="hidden md:block absolute -top-8 -left-12 w-44 h-44 bg-brand-yellow/40 border-3 border-neo-border rounded-2xl pointer-events-none"
        style={{ transform: 'rotate(-12deg)', boxShadow: '6px 6px 0px 0px #1a1a1a' }}
        aria-hidden
      />
      <div
        className="hidden md:block absolute -bottom-12 -right-10 w-52 h-52 bg-brand-pink/35 border-3 border-neo-border rounded-2xl pointer-events-none"
        style={{ transform: 'rotate(8deg)', boxShadow: '6px 6px 0px 0px #1a1a1a' }}
        aria-hidden
      />
      <div className="hidden lg:block absolute top-1/3 right-1/3 w-12 h-12 bg-brand-lime/60 border-3 border-neo-border rounded-full pointer-events-none" aria-hidden />

      <div className="max-w-7xl mx-auto px-5 md:px-8 pt-16 md:pt-20 lg:pt-28 pb-20 md:pb-28 relative">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left — copy */}
          <div className="lg:col-span-7 landing-rise">
            <Tag variant="yellow" icon={<Zap size={11} className="fill-neo-text" strokeWidth={2.5} />}>
              The Creator OS for short-form
            </Tag>

            <h1
              className="mt-6 font-black tracking-tight text-neo-text leading-[0.95] text-5xl sm:text-6xl md:text-7xl lg:text-8xl"
              style={{ letterSpacing: '-0.04em' }}
            >
              Upload <span className="relative inline-block">once<span className="absolute left-0 right-0 -bottom-1 md:-bottom-2 h-3 md:h-4 bg-brand-yellow/70 -z-10 rounded-sm" aria-hidden /></span>.
              <br />
              Post <span className="text-brand-purple">everywhere</span>.
              <br />
              Trend <span className="italic">always</span>.
            </h1>

            <p className="mt-7 text-lg md:text-xl text-neo-text/75 font-medium max-w-xl leading-relaxed">
              Drop a clip. <strong className="text-neo-text">Upload in</strong> publishes it to TikTok, YouTube Shorts, Instagram Reels, and Facebook Reels — with AI agents handling captions, hashtags, scheduling, and trends.
            </p>

            <div className="mt-9 flex flex-col sm:flex-row gap-3">
              <Link
                to={APP_HREF}
                className="btn-primary cta-glow press-scale inline-flex items-center justify-center gap-2 text-base px-6 py-3.5"
              >
                Try the demo
                <ArrowRight size={18} strokeWidth={2.5} />
              </Link>
              <a
                href="#dashboard"
                className="btn-neo press-scale inline-flex items-center justify-center gap-2 text-base px-6 py-3.5 bg-neo-surface"
              >
                <Play size={16} strokeWidth={2.5} />
                See it in action
              </a>
            </div>

            <p className="mt-5 text-xs font-bold uppercase tracking-[0.2em] text-neo-text/55">
              No signup. Instant demo. Connect platforms when you're ready.
            </p>
          </div>

          {/* Right — dashboard preview stack */}
          <div className="lg:col-span-5 relative landing-rise" style={{ animationDelay: '120ms' }}>
            <HeroPreview />
          </div>
        </div>
      </div>
    </section>
  );
}


/** Stylized dashboard preview — pure HTML/CSS, no screenshot needed. */
function HeroPreview() {
  return (
    <div className="relative">
      {/* Floating "Scheduled" pill — top */}
      <div
        className="hidden sm:flex absolute -top-4 -left-3 z-20 items-center gap-2 px-3 py-2 bg-brand-lime border-3 border-neo-border rounded-lg"
        style={{ boxShadow: '4px 4px 0px 0px #1a1a1a', transform: 'rotate(-4deg)' }}
      >
        <CheckCircle2 size={14} strokeWidth={2.75} />
        <span className="font-mono text-[10px] font-bold uppercase tracking-[0.15em]">Shipped to 4</span>
      </div>

      {/* Floating "Trend" sticker — right */}
      <div
        className="hidden sm:flex absolute -top-2 -right-4 z-20 flex-col items-start gap-1 px-3 py-2.5 bg-brand-pink border-3 border-neo-border rounded-lg"
        style={{ boxShadow: '4px 4px 0px 0px #1a1a1a', transform: 'rotate(6deg)' }}
      >
        <span className="font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-neo-text/70">Trend</span>
        <span className="font-black text-sm leading-none">+312%</span>
      </div>

      {/* Main card — stylized dashboard */}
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

        <div className="p-4 md:p-5 space-y-4">
          {/* Header row */}
          <div className="flex items-end justify-between">
            <div>
              <p className="font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-neo-text/55">Today</p>
              <h3 className="font-black text-lg md:text-xl text-neo-text leading-tight">Distribution Queue</h3>
            </div>
            <div
              className="flex items-center gap-1.5 px-2.5 py-1.5 bg-brand-yellow border-2 border-neo-border rounded-md font-black text-[10px]"
              style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
            >
              <Plus size={12} strokeWidth={3} />
              NEW
            </div>
          </div>

          {/* Stats strip */}
          <div className="grid grid-cols-3 gap-2">
            <MiniStat label="Views" value="48.2K" tint="bg-brand-cyan/20" />
            <MiniStat label="Likes" value="6.1K" tint="bg-brand-pink/25" />
            <MiniStat label="Engage" value="14.2%" tint="bg-brand-lime/30" />
          </div>

          {/* Queue items */}
          <div className="space-y-2">
            <QueueRow title="Morning routine hook" status="live" platforms={['tiktok', 'instagram']} />
            <QueueRow title="3 things I stopped doing" status="scheduled" platforms={['youtube', 'tiktok', 'instagram', 'facebook_reels']} />
            <QueueRow title="POV: it's 2 AM" status="draft" platforms={['tiktok', 'instagram']} />
          </div>
        </div>
      </div>

      {/* Floating "AI agent" chip — bottom */}
      <div
        className="hidden md:flex absolute -bottom-4 left-8 z-20 items-center gap-2 px-3 py-2 bg-brand-purple border-3 border-neo-border rounded-lg text-white"
        style={{ boxShadow: '4px 4px 0px 0px #1a1a1a', transform: 'rotate(-3deg)' }}
      >
        <Sparkles size={14} strokeWidth={2.75} />
        <span className="font-mono text-[10px] font-bold uppercase tracking-[0.15em]">Agent active</span>
      </div>
    </div>
  );
}


function MiniStat({ label, value, tint }: { label: string; value: string; tint: string }) {
  return (
    <div className={`px-3 py-2.5 ${tint} border-2 border-neo-border rounded-lg`} style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}>
      <p className="font-mono text-[8px] font-bold uppercase tracking-[0.2em] text-neo-text/65 leading-none">{label}</p>
      <p className="mt-1 font-black text-base text-neo-text leading-none tabular-nums">{value}</p>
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


// ─── 3. Platform Marquee ──────────────────────────────────────────────
function PlatformMarquee() {
  const items = [
    'TIKTOK',
    'YOUTUBE SHORTS',
    'INSTAGRAM REELS',
    'FACEBOOK REELS',
    'UPLOAD IN',
    'UPLOAD IN',
  ];

  return (
    <section
      className="landing-marquee bg-brand-yellow border-b-3 border-neo-border overflow-hidden"
      aria-label="Supported platforms"
    >
      <div className="landing-marquee-track py-4 md:py-5">
        {/* duplicated content for seamless loop */}
        {[0, 1].map((dup) => (
          <div key={dup} className="flex items-center gap-8 md:gap-12 px-6 md:px-8 shrink-0">
            {items.map((item, i) => (
              <React.Fragment key={`${dup}-${i}`}>
                <span className="font-mono font-bold uppercase text-base md:text-xl tracking-[0.18em] text-neo-text whitespace-nowrap">
                  {item}
                </span>
                <Star size={18} strokeWidth={2.5} className="fill-neo-text shrink-0" aria-hidden />
              </React.Fragment>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}


// ─── 4. Workflow ──────────────────────────────────────────────────────
function Workflow() {
  const steps = [
    { n: '01', tint: 'bg-brand-yellow',  icon: <Sparkles size={22} strokeWidth={2.5} />,      title: 'Find the trend',           body: 'AI scans platforms for what\'s exploding in your niche, today.' },
    { n: '02', tint: 'bg-brand-pink',    icon: <Wand2 size={22} strokeWidth={2.5} />,         title: 'Generate the content',     body: 'Hooks, captions, hashtags, CTAs — written per platform, on tone.' },
    { n: '03', tint: 'bg-brand-cyan',    icon: <CalendarClock size={22} strokeWidth={2.5} />, title: 'Schedule the drop',        body: 'Pick a slot or let the agent pick the best one for your audience.' },
    { n: '04', tint: 'bg-brand-lime',    icon: <Send size={22} strokeWidth={2.5} />,          title: 'Publish everywhere',       body: 'Native upload to all four platforms — formats, captions, scheduling handled.' },
  ];
  return (
    <Section id="workflow">
      <FadeSection>
        <SectionEyebrow variant="purple">[ The Workflow ]</SectionEyebrow>
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6 md:gap-12">
          <SectionTitle>From trend to&nbsp;published<br className="hidden md:inline" />in <span className="text-brand-purple">under 60 seconds.</span></SectionTitle>
          <SectionSub className="md:max-w-md">
            Four steps. One workspace. AI does the boring half so you ship more clips and think less about logistics.
          </SectionSub>
        </div>
      </FadeSection>

      <div className="mt-12 md:mt-16 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 md:gap-6 relative">
        {steps.map((s, i) => (
          <FadeSection key={s.n} className={`fade-child`}>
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

              {/* Connecting arrow on lg */}
              {i < steps.length - 1 && (
                <div className="hidden lg:flex absolute top-1/2 -right-5 -translate-y-1/2 z-10 w-9 h-9 bg-neo-text text-neo-bg rounded-full items-center justify-center" aria-hidden>
                  <ArrowRight size={16} strokeWidth={3} />
                </div>
              )}
            </div>
          </FadeSection>
        ))}
      </div>
    </Section>
  );
}


// ─── 5. Features (bento) ──────────────────────────────────────────────
function Features() {
  return (
    <Section id="features" className="bg-neo-surface border-y-3 border-neo-border">
      <FadeSection>
        <SectionEyebrow variant="cyan">[ Features ]</SectionEyebrow>
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
          <SectionTitle>One workspace.<br /><span className="italic">Six</span> tools you can finally close.</SectionTitle>
          <SectionSub className="md:max-w-md">
            Replace TikTok Studio, YouTube Studio, Reels Manager, your scheduler, your trend doc, and your analytics tabs.
          </SectionSub>
        </div>
      </FadeSection>

      <div className="mt-12 md:mt-16 grid grid-cols-1 md:grid-cols-6 gap-5 md:gap-6 auto-rows-[minmax(0,1fr)]">
        {/* Card 1 — Multi-platform publish (large) */}
        <FadeSection className="md:col-span-4 md:row-span-2">
          <FeatureCard
            className="h-full"
            tint="bg-brand-yellow"
            icon={<Layers size={22} strokeWidth={2.5} />}
            title="Multi-platform publish"
            body="One upload, four platforms, native formatting. No re-encoding, no re-captioning. Just ship."
          >
            <div className="mt-5 flex flex-wrap items-center gap-2">
              {ALL_PLATFORMS.map((p) => (
                <span
                  key={p}
                  className="inline-flex items-center gap-2 px-3 py-2 bg-neo-bg border-2 border-neo-border rounded-md font-mono text-[10px] font-bold uppercase tracking-[0.15em]"
                  style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
                >
                  <PlatformIcon name={p} size={14} colored />
                  {PLATFORM_LABELS[p]}
                </span>
              ))}
            </div>
          </FeatureCard>
        </FadeSection>

        {/* Card 2 — Trends */}
        <FadeSection className="md:col-span-2">
          <FeatureCard
            className="h-full"
            tint="bg-brand-pink"
            icon={<TrendingUp size={22} strokeWidth={2.5} />}
            title="AI Trend Analyzer"
            body="Hooks, angles, hashtags, posting times. Tomorrow's trends, today."
          />
        </FadeSection>

        {/* Card 3 — Schedule */}
        <FadeSection className="md:col-span-2">
          <FeatureCard
            className="h-full"
            tint="bg-brand-cyan"
            icon={<CalendarClock size={22} strokeWidth={2.5} />}
            title="Content Calendar"
            body="Drag to a date. See all scheduled drops across platforms at a glance."
          />
        </FadeSection>

        {/* Card 4 — Analytics */}
        <FadeSection className="md:col-span-3">
          <FeatureCard
            className="h-full"
            tint="bg-brand-lime"
            icon={<LineChart size={22} strokeWidth={2.5} />}
            title="Unified analytics"
            body="Views, likes, watch time, engagement rate. Every platform. One dashboard."
          />
        </FadeSection>

        {/* Card 5 — Agents */}
        <FadeSection className="md:col-span-3">
          <FeatureCard
            className="h-full"
            tint="bg-brand-purple text-white"
            iconBgClass="bg-white/95"
            icon={<Bot size={22} strokeWidth={2.5} className="text-neo-text" />}
            title="AI agents on tap"
            body="Tell an agent your goal. It writes captions, builds the schedule, and queues the drops."
            dark
          />
        </FadeSection>

        {/* Card 6 — Connected accounts */}
        <FadeSection className="md:col-span-6">
          <FeatureCard
            className="h-full"
            tint="bg-brand-orange"
            icon={<Link2 size={22} strokeWidth={2.5} />}
            title="Connected accounts, done right"
            body="OAuth handled. Token health visible. Refresh, expiry, retries — all in one accounts hub."
          />
        </FadeSection>
      </div>
    </Section>
  );
}


function FeatureCard({
  className = '',
  tint,
  icon,
  iconBgClass,
  title,
  body,
  children,
  dark = false,
}: {
  className?: string;
  tint: string;
  icon: React.ReactNode;
  iconBgClass?: string;
  title: string;
  body: string;
  children?: React.ReactNode;
  dark?: boolean;
}) {
  return (
    <div
      className={`hover-lift relative ${tint} border-3 border-neo-border rounded-xl p-6 md:p-7 flex flex-col ${className}`}
      style={{ boxShadow: '4px 4px 0px 0px #1a1a1a' }}
    >
      <span
        className={`inline-flex w-12 h-12 ${iconBgClass ?? 'bg-neo-surface'} border-3 border-neo-border rounded-lg items-center justify-center mb-5 shrink-0`}
        style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
      >
        {icon}
      </span>
      <h3 className={`text-xl md:text-2xl font-black tracking-tight ${dark ? 'text-white' : 'text-neo-text'}`}>{title}</h3>
      <p className={`mt-2 text-sm md:text-base font-medium leading-relaxed ${dark ? 'text-white/85' : 'text-neo-text/75'}`}>
        {body}
      </p>
      {children}
    </div>
  );
}


// ─── 6. Dashboard Showcase ────────────────────────────────────────────
function DashboardShowcase() {
  return (
    <Section id="dashboard">
      <FadeSection>
        <div className="text-center max-w-3xl mx-auto">
          <Tag variant="orange">[ The Dashboard ]</Tag>
          <h2
            className="mt-6 font-black tracking-tight text-neo-text text-4xl md:text-6xl lg:text-7xl leading-[1]"
            style={{ letterSpacing: '-0.03em' }}
          >
            One screen.<br />
            <span className="text-brand-orange">Every platform.</span>
          </h2>
          <p className="mt-6 text-lg md:text-xl text-neo-text/70 font-medium">
            Stats update live. Content moves through the queue. Trends pile up. Everything is one click away — across YouTube, TikTok, Instagram, and Facebook.
          </p>
        </div>
      </FadeSection>

      <FadeSection className="mt-14 md:mt-20 relative">
        {/* Annotation stickers */}
        <div
          className="hidden lg:flex absolute -top-6 -left-2 z-30 items-center gap-2 px-3 py-2 bg-brand-lime border-3 border-neo-border rounded-lg"
          style={{ boxShadow: '4px 4px 0px 0px #1a1a1a', transform: 'rotate(-5deg)' }}
        >
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.15em]">Live status</span>
        </div>
        <div
          className="hidden lg:flex absolute top-1/4 -right-4 z-30 items-center gap-2 px-3 py-2 bg-brand-pink border-3 border-neo-border rounded-lg"
          style={{ boxShadow: '4px 4px 0px 0px #1a1a1a', transform: 'rotate(4deg)' }}
        >
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.15em]">Trends pile</span>
        </div>
        <div
          className="hidden lg:flex absolute -bottom-4 left-1/4 z-30 items-center gap-2 px-3 py-2 bg-brand-cyan border-3 border-neo-border rounded-lg"
          style={{ boxShadow: '4px 4px 0px 0px #1a1a1a', transform: 'rotate(-3deg)' }}
        >
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.15em]">All platforms</span>
        </div>

        {/* Browser frame mock */}
        <div
          className="bg-neo-surface border-3 border-neo-border rounded-2xl overflow-hidden"
          style={{ boxShadow: '10px 10px 0px 0px #1a1a1a' }}
        >
          {/* Top bar */}
          <div className="flex items-center gap-2 px-4 py-3 border-b-3 border-neo-border bg-neo-bg">
            <span className="w-3 h-3 rounded-full bg-brand-pink border-2 border-neo-border" />
            <span className="w-3 h-3 rounded-full bg-brand-yellow border-2 border-neo-border" />
            <span className="w-3 h-3 rounded-full bg-brand-lime border-2 border-neo-border" />
            <div className="ml-3 px-3 py-1 bg-neo-surface border-2 border-neo-border rounded-md font-mono text-[10px] font-bold tracking-wider">
              upload.in/app
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-0">
            {/* Sidebar */}
            <aside className="lg:col-span-3 p-5 border-b-3 lg:border-b-0 lg:border-r-3 border-neo-border bg-neo-bg/50">
              <Logo size="sm" />
              <nav className="mt-6 space-y-2">
                {[
                  { label: 'Dashboard', active: true },
                  { label: 'Upload Center', active: false },
                  { label: 'Distribution Queue', active: false },
                  { label: 'Content Calendar', active: false },
                  { label: 'Trend Analyzer', active: false },
                  { label: 'Analytics', active: false },
                  { label: 'Connected Accounts', active: false },
                  { label: 'Content Library', active: false },
                  { label: 'System Health', active: false },
                ].map((item) => (
                  <div
                    key={item.label}
                    className={`px-3 py-2 rounded-md text-xs font-bold ${
                      item.active
                        ? 'bg-brand-yellow border-2 border-neo-border text-neo-text'
                        : 'text-neo-text/65 border-2 border-transparent'
                    }`}
                    style={item.active ? { boxShadow: '2px 2px 0px 0px #1a1a1a' } : {}}
                  >
                    {item.label}
                  </div>
                ))}
              </nav>
            </aside>


            {/* Main */}
            <div className="lg:col-span-9 p-5 md:p-7">
              <div className="flex items-end justify-between mb-5">
                <div>
                  <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-neo-text/55">Overview</p>
                  <h3 className="font-black text-xl md:text-2xl tracking-tight">This week</h3>
                </div>
                <div
                  className="hidden sm:flex items-center gap-1.5 px-3 py-2 bg-brand-yellow border-2 border-neo-border rounded-md font-black text-xs"
                  style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
                >
                  <Plus size={12} strokeWidth={3} /> CREATE
                </div>
              </div>

              {/* Stats */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
                <BigStat label="Views"        value="248.6K" delta="+12.4%" tint="bg-brand-cyan/20"   icon={<Eye size={14} strokeWidth={2.5} />} />
                <BigStat label="Likes"        value="32.1K"  delta="+8.2%"  tint="bg-brand-pink/25"   icon={<Heart size={14} strokeWidth={2.5} />} />
                <BigStat label="Engagement"   value="14.6%"  delta="+1.1%"  tint="bg-brand-lime/30"   icon={<TrendingUp size={14} strokeWidth={2.5} />} />
                <BigStat label="Posted"       value="46"     delta="this week" tint="bg-brand-yellow/40" icon={<Send size={14} strokeWidth={2.5} />} mono />
              </div>

              {/* Two-column lower row */}
              <div className="mt-5 grid grid-cols-1 lg:grid-cols-5 gap-4">
                {/* Queue */}
                <div className="lg:col-span-3 bg-neo-bg border-3 border-neo-border rounded-xl p-4" style={{ boxShadow: '4px 4px 0px 0px #1a1a1a' }}>
                  <div className="flex items-center justify-between mb-3">
                    <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-neo-text/55">Distribution queue</p>
                    <span className="font-mono text-[10px] font-bold text-neo-text/50">3 active</span>
                  </div>
                  <div className="space-y-2">
                    <QueueRow title="Productivity hack #34" status="live" platforms={['tiktok', 'instagram']} />
                    <QueueRow title="What I learned this year" status="scheduled" platforms={['youtube', 'tiktok', 'instagram', 'facebook_reels']} />
                    <QueueRow title="Behind the scenes vlog" status="draft" platforms={['youtube']} />
                  </div>
                </div>

                {/* Trend pile */}
                <div className="lg:col-span-2 bg-neo-bg border-3 border-neo-border rounded-xl p-4" style={{ boxShadow: '4px 4px 0px 0px #1a1a1a' }}>
                  <div className="flex items-center justify-between mb-3">
                    <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-neo-text/55">Trends</p>
                    <Flame size={14} strokeWidth={2.5} className="text-brand-orange" />
                  </div>
                  <div className="space-y-2">
                    {[
                      { kw: '5am routines',  score: 'HIGH', color: 'bg-brand-orange' },
                      { kw: 'AI workflows',  score: 'HIGH', color: 'bg-brand-pink'   },
                      { kw: 'Solo vlogging', score: 'MED',  color: 'bg-brand-yellow' },
                    ].map((t) => (
                      <div key={t.kw} className="flex items-center justify-between p-2 bg-neo-surface border-2 border-neo-border rounded-md">
                        <span className="font-bold text-xs">{t.kw}</span>
                        <span className={`font-mono text-[9px] font-bold tracking-[0.15em] px-1.5 py-0.5 ${t.color} border border-neo-border rounded`}>
                          {t.score}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </FadeSection>

      {/* Inline CTA after showcase */}
      <FadeSection className="mt-12 md:mt-16 text-center">
        <Link to={APP_HREF} className="btn-primary cta-glow press-scale inline-flex items-center gap-2 text-base px-6 py-3.5">
          Open the demo dashboard <ArrowRight size={18} strokeWidth={2.5} />
        </Link>
      </FadeSection>
    </Section>
  );
}


function BigStat({
  label, value, delta, tint, icon, mono = false,
}: { label: string; value: string; delta: string; tint: string; icon: React.ReactNode; mono?: boolean }) {
  return (
    <div className={`${tint} border-3 border-neo-border rounded-xl p-3 md:p-4`} style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}>
      <div className="flex items-center justify-between">
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-neo-text/65">{label}</p>
        <span className="text-neo-text/65">{icon}</span>
      </div>
      <p className="mt-2 font-black text-2xl md:text-3xl text-neo-text tabular-nums leading-none">{value}</p>
      <p className={`mt-1.5 text-[11px] font-bold ${mono ? 'text-neo-text/60' : 'text-emerald-700'}`}>{delta}</p>
    </div>
  );
}


// ─── 7. Multi-Platform Publishing ─────────────────────────────────────
function Publish() {
  return (
    <Section className="bg-neo-text text-neo-bg overflow-hidden">
      <div className="relative">
        <FadeSection>
          <Tag variant="ink" className="!bg-brand-yellow !text-neo-text !border-neo-border">[ Multi-platform publish ]</Tag>
          <div className="mt-6 flex flex-col md:flex-row md:items-end md:justify-between gap-6">
            <h2 className="font-black tracking-tight text-4xl md:text-5xl lg:text-6xl leading-[1] text-neo-bg" style={{ letterSpacing: '-0.025em' }}>
              One clip.<br />
              <span className="text-brand-yellow">Four destinations.</span>
            </h2>
            <p className="text-lg md:text-xl text-neo-bg/75 font-medium max-w-md leading-relaxed">
              Native publishing. Per-platform captions. Per-platform formats. Per-platform timing. <strong className="text-neo-bg">One upload.</strong>
            </p>
          </div>
        </FadeSection>

        <div className="mt-14 md:mt-20 grid grid-cols-1 lg:grid-cols-12 gap-8 md:gap-10 items-center">
          {/* Source clip */}
          <FadeSection className="lg:col-span-4">
            <div
              className="relative bg-neo-bg text-neo-text border-3 border-neo-bg rounded-2xl p-5"
              style={{ boxShadow: '8px 8px 0px 0px #facc15', transform: 'rotate(-2deg)' }}
            >
              <div className="aspect-[9/12] bg-brand-yellow/40 border-3 border-neo-border rounded-lg flex items-center justify-center relative overflow-hidden">
                <Play size={48} strokeWidth={2.5} className="fill-neo-text" />
                <div className="absolute top-2 left-2 flex items-center gap-1 px-2 py-1 bg-neo-bg border-2 border-neo-border rounded text-[9px] font-mono font-bold uppercase tracking-[0.15em]">
                  Source
                </div>
              </div>
              <div className="mt-3">
                <p className="font-black text-base leading-tight">my-clip-final.mp4</p>
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-neo-text/55 mt-1">00:42 &bull; 1080&times;1920</p>
              </div>
            </div>
          </FadeSection>

          {/* Connector + targets */}
          <div className="lg:col-span-8 relative">
            {/* Animated connector — visible on lg+ */}
            <div className="hidden lg:block absolute top-1/2 -left-12 w-12 h-1 landing-dash" aria-hidden />

            <div className="grid grid-cols-2 gap-4 md:gap-5">
              {ALL_PLATFORMS.map((p, i) => (
                <FadeSection key={p}>
                  <PlatformTarget platform={p} index={i} />
                </FadeSection>
              ))}
            </div>
          </div>
        </div>
      </div>
    </Section>
  );
}


function PlatformTarget({ platform, index }: { platform: Platform; index: number }) {
  const tints = ['bg-brand-cyan', 'bg-brand-orange', 'bg-brand-pink', 'bg-brand-purple'];
  const tint = tints[index % tints.length];
  const isWhiteText = platform === 'facebook_reels';
  return (
    <div
      className={`relative ${tint} border-3 border-neo-bg rounded-xl p-4 md:p-5 ${isWhiteText ? 'text-white' : 'text-neo-text'}`}
      style={{ boxShadow: '5px 5px 0px 0px #facc15' }}
    >
      <div className="flex items-center justify-between mb-3">
        <span className="inline-flex w-10 h-10 bg-neo-bg border-3 border-neo-border rounded-lg items-center justify-center text-neo-text" style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}>
          <PlatformIcon name={platform} size={20} colored />
        </span>
        <span className="font-mono text-[9px] font-bold uppercase tracking-[0.2em] opacity-70">Auto-publish</span>
      </div>
      <p className="font-black text-base md:text-lg leading-tight">{PLATFORM_LABELS[platform]}</p>
      <p className="mt-1 text-xs md:text-sm font-medium opacity-80">
        {platform === 'tiktok'         && 'Hook-first caption \u00b7 viral hashtags'}
        {platform === 'youtube'        && 'SEO title \u00b7 description \u00b7 tags'}
        {platform === 'instagram'      && 'Caption + 8 hashtags \u00b7 cover'}
        {platform === 'facebook_reels' && 'Long-form description \u00b7 CTA'}
      </p>
      <div className="mt-3 flex items-center gap-1.5">
        <span className="w-1.5 h-1.5 rounded-full bg-neo-bg animate-pulse" />
        <span className="font-mono text-[9px] font-bold uppercase tracking-[0.2em]">Queued</span>
      </div>
    </div>
  );
}


// ─── 8. AI Trend Analytics ────────────────────────────────────────────
function Trends() {
  const trends = [
    {
      keyword: '5 AM productivity',
      score: 'HIGH', scoreTint: 'bg-brand-orange',
      competition: 'Medium', compTint: 'bg-brand-yellow',
      hook: '"You don\'t need to wake up at 5. You need to do this instead."',
      hashtags: ['#5amclub', '#productivity', '#routine', '#deepwork'],
      time: 'Tue \u00b7 7:30 AM',
      tint: 'bg-neo-surface',
    },
    {
      keyword: 'AI workflows',
      score: 'HIGH', scoreTint: 'bg-brand-pink',
      competition: 'Hard', compTint: 'bg-brand-orange',
      hook: '"I replaced 6 SaaS tools with 3 AI agents \u2014 here\'s the stack."',
      hashtags: ['#aitools', '#workflow', '#productivity', '#solopreneur'],
      time: 'Wed \u00b7 12:15 PM',
      tint: 'bg-brand-purple/15',
    },
    {
      keyword: 'Solo vlogging',
      score: 'MED', scoreTint: 'bg-brand-lime',
      competition: 'Easy', compTint: 'bg-brand-cyan',
      hook: '"POV: a normal Tuesday as a content creator who works alone."',
      hashtags: ['#sololife', '#vlog', '#dayinmylife', '#creatorlife'],
      time: 'Sat \u00b7 9:00 AM',
      tint: 'bg-brand-pink/15',
    },
  ];

  return (
    <Section id="trends">
      <FadeSection>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-end">
          <div className="lg:col-span-7">
            <Tag variant="pink">[ Trend Analyzer ]</Tag>
            <h2 className="mt-6 font-black tracking-tight text-neo-text text-4xl md:text-5xl lg:text-6xl leading-[1.02]" style={{ letterSpacing: '-0.025em' }}>
              Tomorrow's trends. <span className="text-brand-pink">Today's queue.</span>
            </h2>
          </div>
          <SectionSub className="lg:col-span-5 lg:max-w-md">
            Tell the agent your niche. Get hooks, angles, hashtags, and posting times — generated from real-time platform signals.
          </SectionSub>
        </div>
      </FadeSection>

      <div className="mt-12 md:mt-16 grid grid-cols-1 md:grid-cols-3 gap-5 md:gap-6">
        {trends.map((t, i) => (
          <FadeSection key={t.keyword}>
            <div
              className={`hover-lift relative ${t.tint} border-3 border-neo-border rounded-xl p-5 md:p-6 flex flex-col h-full`}
              style={{ boxShadow: '4px 4px 0px 0px #1a1a1a', transform: i === 1 ? 'translateY(-12px)' : '' }}
            >
              {/* Top row: keyword + score */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="inline-flex w-9 h-9 bg-brand-yellow border-2 border-neo-border rounded-md items-center justify-center shrink-0" style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}>
                    <Hash size={14} strokeWidth={2.75} />
                  </span>
                  <p className="font-black text-base text-neo-text truncate">{t.keyword}</p>
                </div>
                <span className={`shrink-0 inline-flex items-center gap-1 px-2 py-1 ${t.scoreTint} border-2 border-neo-border rounded-md font-mono text-[9px] font-bold uppercase tracking-[0.15em]`}>
                  <Flame size={10} strokeWidth={3} />
                  {t.score}
                </span>
              </div>

              {/* Hook */}
              <p className="mt-5 text-base font-bold text-neo-text leading-snug italic">{t.hook}</p>

              {/* Meta */}
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className={`inline-flex items-center gap-1 px-2 py-1 ${t.compTint} border-2 border-neo-border rounded-md font-mono text-[9px] font-bold uppercase tracking-[0.15em]`}>
                  <Target size={10} strokeWidth={3} /> {t.competition}
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-1 bg-neo-bg border-2 border-neo-border rounded-md font-mono text-[9px] font-bold uppercase tracking-[0.15em]">
                  <Clock size={10} strokeWidth={3} /> {t.time}
                </span>
              </div>

              {/* Hashtags */}
              <div className="mt-4 flex flex-wrap gap-1.5">
                {t.hashtags.map((h) => (
                  <span key={h} className="font-mono text-[10px] font-bold text-neo-text/65 px-2 py-0.5 bg-neo-bg border border-neo-border/30 rounded">
                    {h}
                  </span>
                ))}
              </div>

              {/* Spacer + CTA pill */}
              <div className="mt-auto pt-5">
                <div className="flex items-center gap-2 px-3 py-2 bg-neo-text text-neo-bg rounded-lg border-2 border-neo-border w-fit">
                  <Send size={12} strokeWidth={2.75} />
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.15em]">Schedule it</span>
                </div>
              </div>
            </div>
          </FadeSection>
        ))}
      </div>
    </Section>
  );
}


// ─── 9. Automation ────────────────────────────────────────────────────
function Automation() {
  return (
    <Section id="automation" className="bg-neo-surface border-y-3 border-neo-border">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
        {/* Left — copy */}
        <FadeSection className="lg:col-span-5">
          <Tag variant="purple">[ Agent workflows ]</Tag>
          <h2 className="mt-6 font-black tracking-tight text-neo-text text-4xl md:text-5xl lg:text-6xl leading-[1.02]" style={{ letterSpacing: '-0.025em' }}>
            Tell the agent.<br />
            <span className="text-brand-purple">Watch the queue fill.</span>
          </h2>
          <p className="mt-6 text-lg text-neo-text/70 font-medium leading-relaxed max-w-md">
            Describe what you want. The agent writes the captions, picks the hashtags, schedules the drops — and explains every decision.
          </p>

          <ul className="mt-7 space-y-3">
            {[
              'Draft 7 days of clips from one prompt',
              'Auto-tune captions per platform tone',
              'Re-schedule misses without losing context',
              'Review every action before it ships',
            ].map((item) => (
              <li key={item} className="flex items-start gap-3">
                <span className="inline-flex w-6 h-6 bg-brand-lime border-2 border-neo-border rounded-md items-center justify-center shrink-0 mt-0.5" style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}>
                  <CheckCircle2 size={12} strokeWidth={3} />
                </span>
                <span className="text-base font-bold text-neo-text">{item}</span>
              </li>
            ))}
          </ul>
        </FadeSection>

        {/* Right — agent dialog mock */}
        <FadeSection className="lg:col-span-7 relative">
          <div
            className="bg-neo-bg border-3 border-neo-border rounded-2xl p-5 md:p-6"
            style={{ boxShadow: '6px 6px 0px 0px #1a1a1a' }}
          >
            <div className="flex items-center justify-between mb-4 pb-4 border-b-3 border-neo-border">
              <div className="flex items-center gap-2">
                <span className="inline-flex w-9 h-9 bg-brand-purple border-3 border-neo-border rounded-md items-center justify-center text-white" style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}>
                  <Bot size={16} strokeWidth={2.5} />
                </span>
                <div>
                  <p className="font-black text-sm leading-none">Schedule Agent</p>
                  <p className="font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-neo-text/55 mt-1">Online &bull; Gemini AI</p>
                </div>
              </div>
              <span className="flex items-center gap-1.5 px-2 py-1 bg-brand-lime border-2 border-neo-border rounded-md font-mono text-[9px] font-bold uppercase tracking-[0.15em]">
                <span className="w-1.5 h-1.5 rounded-full bg-neo-text animate-pulse" /> ACTIVE
              </span>
            </div>

            {/* Dialog */}
            <div className="space-y-3">
              <ChatBubble who="user">
                Plan my next 7 days. 5am routine niche. 3 clips per day across all platforms.
              </ChatBubble>
              <ChatBubble who="agent">
                Built a 21-clip schedule across TikTok, Reels, Shorts, and Facebook.
                Hooks tuned per platform. Best posting windows in your timezone.
                <span className="block mt-2 font-mono text-[10px] uppercase tracking-[0.15em] text-neo-text/55">3 trends pulled &bull; 21 captions written &bull; 21 slots booked</span>
              </ChatBubble>
              <ChatBubble who="agent" tint="bg-brand-lime/30">
                Ready to ship. Review the queue before I publish?
              </ChatBubble>
            </div>

            {/* Action row */}
            <div className="mt-5 pt-5 border-t-3 border-neo-border flex items-center gap-2">
              <button className="btn-primary press-scale text-xs">Review queue</button>
              <button className="btn-neo press-scale text-xs bg-neo-surface">Edit prompt</button>
              <span className="ml-auto font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-neo-text/55">21 actions queued</span>
            </div>
          </div>

          {/* Floating "+21" sticker */}
          <div
            className="hidden md:flex absolute -bottom-5 -right-3 z-10 flex-col items-center px-4 py-3 bg-brand-orange border-3 border-neo-border rounded-xl"
            style={{ boxShadow: '5px 5px 0px 0px #1a1a1a', transform: 'rotate(6deg)' }}
          >
            <span className="font-mono text-[9px] font-bold uppercase tracking-[0.2em]">Drops queued</span>
            <span className="font-black text-3xl leading-none mt-1 tabular-nums">+21</span>
          </div>
        </FadeSection>
      </div>
    </Section>
  );
}


function ChatBubble({ who, children, tint }: { who: 'user' | 'agent'; children: React.ReactNode; tint?: string }) {
  const isUser = who === 'user';
  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[85%] px-4 py-3 border-3 border-neo-border rounded-xl text-sm font-medium leading-snug ${
          isUser ? 'bg-brand-yellow text-neo-text' : tint ?? 'bg-neo-surface text-neo-text'
        }`}
        style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
      >
        <p className="font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-neo-text/55 mb-1">
          {isUser ? 'You' : 'Agent'}
        </p>
        {children}
      </div>
    </div>
  );
}


// ─── 10. Testimonials ─────────────────────────────────────────────────
function Testimonials() {
  const stats = [
    { value: '12K+',   label: 'Creators' },
    { value: '4',      label: 'Platforms' },
    { value: '60s',    label: 'Avg time-to-publish' },
    { value: '99.97%', label: 'Uptime' },
  ];
  const quotes = [
    {
      quote: 'Replaced four tabs and a spreadsheet. I post 3\u00d7 more clips and never miss a window.',
      name: 'Jess M.',
      role: 'Solo creator \u00b7 480K',
      tint: 'bg-brand-yellow',
      sticker: 'SHIPPED',
    },
    {
      quote: 'Our clipper team runs 80 accounts on Upload in. The unified queue is non-negotiable.',
      name: 'Marco P.',
      role: 'Agency lead \u00b7 ScalePost',
      tint: 'bg-brand-pink/30',
      sticker: 'AGENCY',
    },
    {
      quote: 'The Trend Analyzer pays for itself in a week. Hooks, hashtags, posting time \u2014 done.',
      name: 'Priya R.',
      role: 'Newsletter creator',
      tint: 'bg-brand-cyan/25',
      sticker: 'TRENDING',
    },
  ];

  return (
    <Section>
      {/* Stat strip */}
      <FadeSection>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-5 mb-16 md:mb-24">
          {stats.map((s) => (
            <div
              key={s.label}
              className="bg-neo-surface border-3 border-neo-border rounded-xl px-5 py-6 text-center"
              style={{ boxShadow: '4px 4px 0px 0px #1a1a1a' }}
            >
              <p className="font-black text-3xl md:text-5xl text-neo-text leading-none tabular-nums" style={{ letterSpacing: '-0.03em' }}>
                {s.value}
              </p>
              <p className="mt-2 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-neo-text/65">{s.label}</p>
            </div>
          ))}
        </div>
      </FadeSection>

      <FadeSection>
        <div className="text-center max-w-2xl mx-auto mb-12 md:mb-14">
          <Tag variant="lime">[ Loved by clippers ]</Tag>
          <h2 className="mt-6 font-black tracking-tight text-neo-text text-4xl md:text-5xl lg:text-6xl leading-[1]" style={{ letterSpacing: '-0.025em' }}>
            Built by creators.<br />Used by <span className="text-brand-purple">teams</span>.
          </h2>
        </div>
      </FadeSection>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 md:gap-6">
        {quotes.map((q, i) => (
          <FadeSection key={q.name}>
            <div
              className={`hover-lift relative ${q.tint} border-3 border-neo-border rounded-xl p-6 md:p-7 flex flex-col h-full`}
              style={{ boxShadow: '4px 4px 0px 0px #1a1a1a' }}
            >
              <Quote size={26} strokeWidth={2.5} className="text-neo-text/40 mb-3" />
              <p className="text-base md:text-lg font-bold text-neo-text leading-snug">{q.quote}</p>
              <div className="mt-auto pt-5 flex items-center gap-3 border-t-2 border-neo-border/20">
                <span
                  className="inline-flex w-10 h-10 bg-neo-text text-neo-bg rounded-full items-center justify-center font-black text-sm border-2 border-neo-border"
                  style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}
                >
                  {q.name.charAt(0)}
                </span>
                <div>
                  <p className="font-black text-sm leading-tight">{q.name}</p>
                  <p className="font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-neo-text/65 mt-0.5">{q.role}</p>
                </div>
              </div>

              {/* Rotated sticker */}
              <div
                className="hidden md:flex absolute -top-3 -right-3 px-2.5 py-1 bg-neo-text text-neo-bg border-3 border-neo-border rounded-md font-mono text-[9px] font-bold uppercase tracking-[0.2em]"
                style={{ boxShadow: '3px 3px 0px 0px #1a1a1a', transform: `rotate(${i % 2 === 0 ? 6 : -6}deg)` }}
              >
                {q.sticker}
              </div>
            </div>
          </FadeSection>
        ))}
      </div>
    </Section>
  );
}


// ─── 11. Final CTA ────────────────────────────────────────────────────
function FinalCTA() {
  return (
    <section className="relative bg-brand-yellow border-y-3 border-neo-border overflow-hidden">
      <div className="absolute inset-0 ambient-dot-grid pointer-events-none opacity-50" aria-hidden />
      <div className="hidden md:block absolute top-8 left-12 w-20 h-20 bg-brand-pink/60 border-3 border-neo-border rounded-xl pointer-events-none" style={{ transform: 'rotate(-12deg)', boxShadow: '4px 4px 0px 0px #1a1a1a' }} aria-hidden />
      <div className="hidden md:block absolute bottom-10 right-16 w-16 h-16 bg-brand-purple/70 border-3 border-neo-border rounded-full pointer-events-none" style={{ boxShadow: '4px 4px 0px 0px #1a1a1a' }} aria-hidden />
      <div className="hidden md:block absolute top-1/2 right-1/4 w-10 h-10 bg-brand-cyan border-3 border-neo-border rounded-md pointer-events-none" style={{ transform: 'rotate(20deg)', boxShadow: '3px 3px 0px 0px #1a1a1a' }} aria-hidden />

      <FadeSection className="relative max-w-7xl mx-auto px-5 md:px-8 py-20 md:py-32 text-center">
        <Tag variant="ink" rotate={-3}>[ Ready when you are ]</Tag>
        <h2
          className="mt-7 font-black tracking-tight text-neo-text text-5xl sm:text-6xl md:text-7xl lg:text-8xl leading-[0.95]"
          style={{ letterSpacing: '-0.04em' }}
        >
          Stop uploading.<br />
          Start <span className="italic">Upload in.</span>
        </h2>
        <p className="mt-7 max-w-xl mx-auto text-lg md:text-xl text-neo-text/80 font-medium">
          One workspace. Four platforms. Zero spreadsheets. Demo runs without signup.
        </p>
        <div className="mt-10 flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            to={APP_HREF}
            className="btn-neo press-scale inline-flex items-center justify-center gap-2 text-base px-7 py-4 bg-neo-text !text-neo-bg !border-neo-border"
            style={{ boxShadow: '4px 4px 0px 0px #fb923c' }}
          >
            <Zap size={18} strokeWidth={2.5} />
            Try the demo
            <ArrowRight size={18} strokeWidth={2.5} />
          </Link>
          <a
            href="#workflow"
            className="btn-neo press-scale inline-flex items-center justify-center gap-2 text-base px-7 py-4 bg-neo-surface"
          >
            How it works
          </a>
        </div>
      </FadeSection>
    </section>
  );
}


// ─── 12. Footer ───────────────────────────────────────────────────────
function Footer() {
  const cols: Array<{ title: string; links: Array<{ label: string; href: string; external?: boolean }> }> = [
    {
      title: 'Product',
      links: [
        { label: 'Workflow', href: '#workflow' },
        { label: 'Features', href: '#features' },
        { label: 'Dashboard', href: '#dashboard' },
        { label: 'Trend Analyzer', href: '#trends' },
        { label: 'Try the demo', href: APP_HREF },
      ],
    },
    {
      title: 'Platforms',
      links: [
        { label: 'TikTok',           href: APP_HREF },
        { label: 'YouTube Shorts',   href: APP_HREF },
        { label: 'Instagram Reels',  href: APP_HREF },
        { label: 'Facebook Reels',   href: APP_HREF },
      ],
    },
    {
      title: 'Resources',
      links: [
        { label: 'Brand & design system', href: '#' },
        { label: 'Status',                href: '#' },
        { label: 'Changelog',             href: '#' },
        { label: 'Contact',               href: 'mailto:hello@upload.in', external: true },
      ],
    },
    {
      title: 'Legal',
      links: [
        { label: 'Privacy', href: '/privacy' },
        { label: 'Terms',   href: '/terms' },
      ],
    },
  ];

  return (
    <footer className="border-t-3 border-neo-border bg-neo-surface">
      {/* Marquee strip */}
      <div className="bg-neo-text text-neo-bg overflow-hidden border-b-3 border-neo-border landing-marquee">
        <div className="landing-marquee-track py-3">
          {[0, 1].map((dup) => (
            <div key={dup} className="flex items-center gap-8 px-6 shrink-0">
              {Array.from({ length: 8 }).map((_, i) => (
                <React.Fragment key={`${dup}-${i}`}>
                  <span className="font-mono font-bold uppercase text-sm tracking-[0.25em] whitespace-nowrap">
                    Upload in
                  </span>
                  <span className="text-brand-yellow text-lg">{'\u2605'}</span>
                </React.Fragment>
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-5 md:px-8 py-14 md:py-20">
        <div className="grid grid-cols-2 md:grid-cols-12 gap-10">
          {/* Brand col */}
          <div className="col-span-2 md:col-span-4">
            <Logo size="md" />
            <p className="mt-5 text-sm font-medium text-neo-text/65 max-w-xs leading-relaxed">
              The creator OS for short-form. One drop. Four platforms. AI on autopilot.
            </p>
            <div className="mt-6 flex items-center gap-2">
              <a href="#" aria-label="Twitter" className="hover-lift inline-flex w-10 h-10 bg-neo-bg border-3 border-neo-border rounded-md items-center justify-center" style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}>
                <Twitter size={16} strokeWidth={2.5} />
              </a>
              <a href="#" aria-label="GitHub" className="hover-lift inline-flex w-10 h-10 bg-neo-bg border-3 border-neo-border rounded-md items-center justify-center" style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}>
                <Github size={16} strokeWidth={2.5} />
              </a>
            </div>
          </div>

          {cols.map((col) => (
            <div key={col.title} className="col-span-1 md:col-span-2">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-neo-text/55 mb-4">{col.title}</p>
              <ul className="space-y-2.5">
                {col.links.map((link) => {
                  const isInternalRoute = link.href.startsWith('/');
                  const baseClass = 'text-sm font-bold text-neo-text/75 hover:text-neo-text transition-colors';
                  return (
                    <li key={link.label}>
                      {link.external ? (
                        <a href={link.href} className={baseClass}>{link.label}</a>
                      ) : isInternalRoute ? (
                        <Link to={link.href} className={baseClass}>{link.label}</Link>
                      ) : (
                        <a href={link.href} className={baseClass}>{link.label}</a>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-14 pt-6 border-t-3 border-neo-border flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-neo-text/55">
            &copy; {new Date().getFullYear()} Upload in &bull; Built for creators
          </p>
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-neo-text/55 flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> All systems normal
          </p>
        </div>
      </div>
    </footer>
  );
}

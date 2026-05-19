# Upload in — Brand & Marketing System

> A complete branding, marketing, and landing-page strategy for **Upload in**, a modern AI-powered creator tool for short-form, multi-platform publishing.

---

## Phase 1 — Product Analysis

### 1.1 Product Positioning
**Upload in** is the *control room for short-form creators*. One bold workspace where a creator drops a clip and it lands on YouTube Shorts, TikTok, Instagram Reels and Facebook Reels — with AI doing the trend research, captioning, scheduling, and analytics.

It is **not** another social media scheduler. It is a **creator operating system** built for the speed of TikTok-era content production: trend in, edit out, post everywhere, learn fast, repeat.

### 1.2 Product Identity
- **Category:** Creator OS / multi-platform short-form publishing
- **Form:** Web SaaS dashboard + AI agents
- **Personality:** A confident creative producer who never sleeps
- **Energy:** Fast, opinionated, irreverent, premium

### 1.3 Value Proposition
> *Upload one clip. Land it everywhere. Let AI do the boring half.*

One workflow replaces:
- 4 platform uploaders
- A trend research tab
- A scheduling spreadsheet
- A caption-writing doc
- A multi-tab analytics dashboard

### 1.4 Pain Points Solved
| Creator pain | What Upload in does |
|---|---|
| Re-uploading the same clip 4 times | One drop → multi-platform publish |
| Guessing what's trending | AI Trend Analyzer with hooks, angles, hashtags |
| Writing captions per platform | GPT/Gemini-powered platform-tuned captions |
| Forgetting to post on time | Schedule queue + auto-publish + retries |
| Stitching analytics from 4 dashboards | Unified analytics with platform breakdown |
| OAuth chaos with creator accounts | Connected Accounts hub with token health |
| "Did the post actually go live?" anxiety | Distribution Queue with status, retries, logs |

### 1.5 Unique Selling Points
1. **One queue, four platforms** — YouTube Shorts, TikTok, Reels, Facebook Reels native publishing.
2. **Agent-driven workflows** — AI agents handle trend research, hooks, hashtags, scheduling.
3. **Trend → Post pipeline** — go from "what's hot today?" to "scheduled to post" in under 60 seconds.
4. **Unified analytics** — every platform, every clip, one dashboard.
5. **Demo-mode first** — explore the product with zero setup, zero auth.

### 1.6 Emotional Selling Points
- **Relief** — the chaos of 4 platforms collapses into one screen.
- **Confidence** — the AI tells you what to post, not just when.
- **Speed** — content goes from idea to live in minutes.
- **Pride** — the dashboard looks better than your favorite SaaS tool.
- **Belonging** — designed *by* creators, *for* creators, not enterprises.

### 1.7 Product Personality
- 70% **producer** — gets stuff done, no fluff
- 20% **strategist** — knows what's trending, why it matters
- 10% **mischief** — confident, slightly playful, never corporate

### 1.8 Brand Voice
**Bold, direct, creator-native.** Sentences are short. Verbs do the work. No jargon. No "leverage." No "synergy." Talks to creators like a smart friend who runs a media company.

**Voice rules:**
- Use active voice. *"Schedule it."* not *"It can be scheduled."*
- Punch lines, not paragraphs.
- Humor by understatement, not memes.
- Numbers > adjectives. *"4 platforms, 1 click."* > *"Powerful publishing."*
- Speak in second person ("you", "your") to creators.

### 1.9 Product Vibe
A late-night creator studio. Yellow lamp. Black grid notebook. Sharpie on butter-cream paper. Speed-run energy. Confident posters on the wall.

### 1.10 Marketing Angle
**"Stop uploading. Start *Upload in.*"**

The wedge angle is the *plural-platform pain*. Every short-form creator has 4 tabs open right now. We close them.

### 1.11 Product Analogies
- **Linear for creators** — opinionated, fast, designed for one workflow done excellently.
- **Notion for short-form** — flexible content creation, one shared brain.
- **Figma for posting** — multiplayer-feeling, modern, made for creative teams.
- **Stripe for distribution** — invisible plumbing across platforms.

### 1.12 Creator Economy Relevance
Short-form is now the dominant content format. Creators run multi-platform by default; agencies and clipper teams operate at industrial scale. The TAM is every individual or team who has ever opened TikTok Studio + YouTube Studio in the same browser session — and that number only grows.

### 1.13 Product Storytelling
**The story we tell:**
> Six years ago, a creator posted to one platform. Today, a creator posts the same clip four times, in four formats, on four schedules, in four dashboards. *Upload in* is the tool that should have existed two years ago. Drop the clip. We handle the rest.

### 1.14 Startup Narrative
**Founder POV:** "We were clippers. We were creators. We were sick of duct-taping 6 tools. So we built the one we wanted." Tone: tired-of-this-energy. Authority via lived experience, not credentials.

### 1.15 Competitive Differentiation
| | Generic schedulers (Buffer/Hootsuite) | Creator clouds (Later, Metricool) | Upload in |
|---|---|---|---|
| Native short-form publishing | Partial | Partial | **Yes — all 4** |
| AI trend research | No | Light | **Agent-driven** |
| Caption generation | No | Light | **Per-platform tuned** |
| Built for clippers/agencies | No | Some | **Yes** |
| Modern UI for Gen Z teams | No | No | **Yes — Neo Brutalism** |
| Demo mode (no signup) | No | No | **Yes** |

---

## Phase 2 — Visual Branding Research

### 2.1 Brand Direction
**Neo Brutalism × Creator Studio.** Confident, expressive, screenshot-worthy. The product is a tool, but it should *feel* like a poster.

### 2.2 Visual Identity System
Six principles, used everywhere:
1. **Thick borders** (3px ink) on every meaningful surface.
2. **Hard shadows** (offset, no blur) — `4px 4px 0 0 #1a1a1a` baseline.
3. **Butter-cream canvas** (`#fffbeb`) — not white, not gray, never neutral.
4. **Loud accent colors** in geometric blocks, not gradients.
5. **Asymmetric grids** — rotated cards, off-axis composition.
6. **Mono labels + display headlines** — Space Mono uppercase tags, Space Grotesk display.

### 2.3 Color Palette
Aligned with `src/index.css` `@theme` tokens — already shipping in the dashboard.

| Token | Hex | Role |
|---|---|---|
| `--color-neo-bg` | `#fffbeb` | Page canvas — butter cream |
| `--color-neo-surface` | `#ffffff` | Card / surface |
| `--color-neo-border` | `#1a1a1a` | All borders, ink, primary text |
| `--color-neo-text` | `#1a1a1a` | Body text |
| `--color-brand-yellow` | `#facc15` | Primary CTA, highlight |
| `--color-brand-orange` | `#fb923c` | Energy / live / publishing |
| `--color-brand-pink` | `#f472b6` | Playful / engagement |
| `--color-brand-purple` | `#8b5cf6` | AI / intelligence |
| `--color-brand-cyan` | `#06b6d4` | Data / connection / interactive |
| `--color-brand-lime` | `#a3e635` | Success / shipped |

**Pairing rules:**
- Primary CTA — yellow on cream with ink border.
- AI surfaces — purple block, ink border, white inner.
- Live/posting — orange block with pulse.
- Trend hot — pink + yellow pairing.
- Data/charts — cyan accent on white.

### 2.4 Typography Direction
- **Display & body:** *Space Grotesk* (400 / 500 / 600 / 700).
- **Mono labels & code:** *Space Mono* (400 / 700).
- **Headlines:** Tight tracking (`tracking-tight` / `-tracking-2`), heavy weight (`font-black`).
- **Tags:** Uppercase, wide tracking (`tracking-[0.2em]`), Space Mono, 10–11px.
- **Numerals:** Tabular nums for stats. Big and proud.

### 2.5 Motion Direction
- **No Framer Motion on the landing page.** CSS only.
- **Hover lift:** `translate(-1px,-1px)` + shadow grows from 4px → 6px.
- **Press:** `translate(2px,2px)` + shadow shrinks to 1px.
- **Entrance:** subtle fade + 6px upward, 220ms cubic-bezier.
- **Marquee:** infinite horizontal scroll for platform strip.
- **No parallax. No scroll-jacking. No fancy reveals.**

### 2.6 Icon Direction
- **Library:** `lucide-react` for utility icons.
- **Style:** 1.75–2px stroke, square caps, no fills (except for emphasis).
- **Brand glyphs:** Custom SVG components for YouTube / TikTok / Instagram / Facebook (brand-accurate).
- **Composition:** Icons sit in colored squares with ink borders and hard shadows.

### 2.7 Illustration Style
- Geometric, flat, no gradients.
- Stickers > illustrations.
- Hand-drawn arrows, sharpie underlines, asterisks.
- Stars, sparkles, lightning bolts as accent shapes.

### 2.8 Background Style
- Butter cream base.
- Subtle 24px dot grid (`ambient-dot-grid` already in `index.css`).
- Sparse decorative blocks rotated `±6–12°` in muted brand tints.
- No gradients, no blurs.

### 2.9 Graphic Elements
- Sticker tags (rotated rectangles with hard shadows)
- Mono code-style labels — `[ AI / TREND ]`, `[ 04 PLATFORMS ]`
- Hand-drawn arrows pointing to features
- Highlighter swipes under headline words
- Number cards (`01`, `02`, `03`) with thick borders

### 2.10 Sticker Concepts
- "**SHIPPED**" stamp (lime block, ink border, slight rotation)
- "**🔥 TREND**" (pink block)
- "**AI**" (purple corner badge)
- "**LIVE**" (orange with pulsing dot)
- "**1 of 4**" platform counter

### 2.11 Shape Language
- **Primary:** rounded rectangles (`rounded-lg`, 8px radius)
- **Accents:** circles for status dots, squares for icons, triangles sparingly
- **Composition:** off-grid, rotated `-6° / +12°`, layered

### 2.12 Marketing Visual Style
Every marketing asset should look like it was printed — not rendered. Heavy ink, slight imperfection, expressive type. Dashboards shown as if pinned to a corkboard.

### 2.13 Poster Concepts
- **"UPLOAD IN EVERYWHERE"** — giant black headline, four colored platform squares stacked, bold and minimal.
- **"4 PLATFORMS / 1 QUEUE / 0 ANXIETY"** — three vertical blocks, sharpie underlines on the numbers.
- **"WHILE YOU SLEEP, WE POST"** — yellow night-sky panel, moon sticker, scheduled-time stamp.

### 2.14 Banner Concepts
- Horizontal marquee strip: "UPLOAD IN — TIKTOK • REELS • SHORTS • FACEBOOK — UPLOAD IN — ..." infinite scroll, ink-on-yellow.
- "SHIP YOUR CLIP IN 60 SECONDS" — countdown digits as a hero banner.

### 2.15 Presentation Concepts
Pitch deck slides as posters. One claim per slide. Big number, big verb, big shadow.

### 2.16 Hero Section Concepts
- **Asymmetric two-column** — left: oversized headline + dual CTA; right: stacked dashboard preview + floating trend card + posting status sticker.
- **Marquee strip below** the hero with platform glyphs scrolling.

### 2.17 Dashboard Showcase Concepts
- Dashboard screenshot framed in a thick-ink phone-mockup style "polaroid" with tape stickers in corners.
- Floating analytics cards orbiting the dashboard image with hand-drawn arrows pointing to features.

### 2.18 Social Media Campaign Visual Ideas
- **"4 tabs → 1 tab"** before/after carousel
- **"My queue this week"** screenshot of distribution queue with handwritten annotations
- **Trend card flip** — front: keyword, back: hook + hashtags + CTA
- **"Ship clip"** speed-run video, 15-second timer overlay

### 2.19 TikTok / Reels Marketing Ideas
- POV: *"You found out one upload posts to 4 platforms"*
- Day-in-the-life of a clipper running 50 accounts via Upload in
- "I posted 100 clips in 7 days using AI" speed-run
- "Stop using TikTok Studio" provocation series
- Trend Analyzer reaction format: read the AI suggestion → cut to posting → cut to results

---

## Phase 3 — Marketing Copywriting

### 3.1 Slogans
- **Upload in everywhere.**
- **One drop. Four platforms.**
- **Stop uploading. Start *Upload in*.**
- **The creator OS for short-form.**
- **Less tabs. More clips.**

### 3.2 Taglines
- *The control room for short-form creators.*
- *Drop the clip. We handle the rest.*
- *AI agents, multi-platform publishing, zero spreadsheets.*
- *Built by clippers. For clippers.*

### 3.3 Hero Headlines (variants)
- **Upload once. Post everywhere. Trend always.**
- **Your clips, on every platform, on autopilot.**
- **The end of the four-tab upload.**
- **Ship short-form like a media company.**

### 3.4 Sub-headlines
- *Upload in publishes your clip to YouTube Shorts, TikTok, Instagram Reels, and Facebook Reels — with AI handling captions, hashtags, scheduling, and trends.*
- *One workspace replaces TikTok Studio, YouTube Studio, Reels Manager, your scheduler, your trend doc, and your analytics tabs.*

### 3.5 CTA Copywriting
- **Primary:** `Try the demo →` (no signup, instant)
- **Secondary:** `See it in action`
- **Sticky nav:** `Open the app`
- **Footer CTA:** `Start uploading in →`

### 3.6 Onboarding Copy
- Welcome screen — *"Drop a clip. Watch it land."*
- Step 1 — *"Connect your platforms. Or skip and run demo mode."*
- Step 2 — *"Upload one video. We'll prep it for every platform."*
- Step 3 — *"Pick a time. Or let AI pick the best one."*
- Done — *"Shipped. Track every view in one dashboard."*

### 3.7 Feature Descriptions
- **Multi-platform publish** — *One upload, four platforms, native formatting. No re-encoding. No re-captioning. Just ship.*
- **AI trend analyzer** — *Tell the agent your niche. Get tomorrow's hooks today, with hashtags, angles, and posting times.*
- **Smart scheduling** — *Drag a clip onto a date. AI picks the best slot if you don't.*
- **Distribution queue** — *Live status across every platform. Auto-retries. No more "did it post?" anxiety.*
- **Unified analytics** — *Views, likes, watch time, engagement. Every platform. One screen.*
- **Connected accounts** — *OAuth done right. Token health, refresh, expiry warnings, all visible.*

### 3.8 Promotional Copy
- *"Posting to four platforms manually is a tax on creators. We refund it."*
- *"Your spreadsheet was the prototype. Upload in is the product."*
- *"60 seconds from idea to scheduled. Time us."*

### 3.9 Launch Campaign Ideas
- **Beta wait-list** with creator-tier perks: *"First 1,000 creators get lifetime Pro."*
- **Public build log on TikTok** — weekly "what shipped" posters.
- **"Replace your stack"** comparison page — show 6 logos crossed out.
- **Open the dashboard demo without signup** — viral moment via "no-login required" tweets.

### 3.10 Creator-Focused Messaging
- *"Built by creators who got tired of TikTok Studio. (Yes, all of it.)"*
- *"For solo creators, clipper teams, and agencies running 50+ accounts."*
- *"You make the clip. We make it inevitable."*

### 3.11 Startup Pitch Messaging
> Short-form is the dominant content format on the internet, but the workflow tooling for creators stopped at v1. *Upload in* is the creator OS — one workspace where AI agents research trends, generate captions, and publish across YouTube Shorts, TikTok, Instagram Reels, and Facebook Reels. We replace 6 tools with one opinionated product, designed for the next generation of creator teams.

---

## Phase 4 — Landing Page Strategy

### 4.1 Landing Page Structure (top → bottom)
1. **Sticky nav** — logo, sparse links, primary CTA
2. **Hero** — headline, sub, dual CTA, dashboard preview
3. **Platform marquee** — TikTok / Reels / Shorts / Facebook scrolling strip
4. **AI Workflow** — 4-step pipeline visualization
5. **Features bento** — 6 feature cards in asymmetric grid
6. **Dashboard showcase** — large product screenshot + annotation cards
7. **Multi-platform publish** — one-clip-to-four-platforms diagram
8. **AI Trend Analytics** — sample trend cards
9. **Automation** — agent workflow showcase
10. **Testimonials / Social proof** — creator quotes + stat strip
11. **Final CTA** — bold closing block
12. **Footer** — links + brand strip

### 4.2 User Flow
Land → Read headline → Glance at dashboard → Scroll for features → "Try demo" → Lands in `/app` demo mode → Magic moment.

### 4.3 Section Hierarchy
- **Above the fold:** Headline + CTA + 1 visual proof.
- **First scroll:** Platform breadth (the wedge).
- **Second scroll:** AI capability (the moat).
- **Third scroll:** Product depth (dashboard).
- **Fourth scroll:** Use cases (publish/trends/automation).
- **Final scroll:** Social proof + CTA.

### 4.4 Scroll Storytelling
*Pain → Wedge → AI promise → Product proof → Use cases → Trust → Action.*

### 4.5 Visual Hierarchy
- **H1:** 56–96px, font-black, ink
- **H2:** 36–56px, font-black, ink
- **H3:** 22–28px, font-bold
- **Body:** 16–18px, font-medium
- **Tags:** 10–11px, mono uppercase, tracking-widest

### 4.6 CTA Placement Strategy
- **Nav** — always-visible primary CTA (top right)
- **Hero** — dual CTA (Try demo + See it work)
- **After Workflow** — soft secondary CTA inline
- **After Dashboard showcase** — repeat primary CTA
- **Final block** — oversized closing CTA
- **Footer** — text link CTA

### 4.7 Responsive Strategy
- **Mobile-first.** Single column below `lg`.
- Hero text scales `text-5xl → text-7xl → text-8xl`.
- Bento grid collapses to stacked cards.
- Marquee shrinks to small scroll.
- All shadows reduced to `3px 3px` on mobile to keep crispness.
- All decorative rotated blocks hidden below `md`.

### 4.8 Mobile-First Experience
- Touch targets ≥ 44px.
- Single-column hero with CTA above the fold.
- Sticky nav collapses to logo + single CTA.
- No horizontal scroll except the platform marquee (intentional).

### 4.9 Conversion-Focused Flow
The friction-killer is **demo mode**. The CTA never says "Sign up." It says "Try demo" and links straight to the working app.

### 4.10 Marketing Screenshot Strategy
Every section is screenshot-able. Bold, cropped, no clutter. Designers can crop hero, dashboard, trend cards, automation diagram → instant TikTok/X assets.

---

## Phase 5 — Landing Page Design (section-by-section spec)

For each section: **Layout · Visual · Type · Animation · Icon · Interaction · Copy · CTA.**

### 5.1 Hero
- **Layout:** Asymmetric two-column on desktop (`grid-cols-12`, headline 7-col, visual 5-col). Stacked on mobile.
- **Visual:** Background — butter cream + ambient dot grid. Floating rotated yellow square (top-left, -8°), pink square (bottom-right, +6°). Right column: dashboard preview card (tilted -3°), trend sticker, "scheduled" status pill.
- **Type:** H1 — `font-black tracking-tight text-6xl md:text-8xl`. Sub — `text-lg md:text-xl font-medium text-neo-text/70`.
- **Animation:** Static. Hero loads instantly. No entrance animation (perf).
- **Icons:** Lucide `Zap` in the eyebrow tag.
- **Interaction:** Both CTAs use the existing `.btn-primary` / `.btn-neo` lift-on-hover.
- **Copy:**
  > Eyebrow: `[ ⚡ THE CREATOR OS FOR SHORT-FORM ]`
  > H1: **Upload once. Post everywhere. Trend always.**
  > Sub: *Drop a clip. Upload in publishes it to YouTube Shorts, TikTok, Reels and Facebook — with AI agents handling captions, hashtags, scheduling and trends.*
- **CTAs:** `Try the demo →` (yellow) · `See it in action` (white)

### 5.2 Platform Integrations (Marquee)
- **Layout:** Full-bleed strip below hero, ink-on-yellow, infinite horizontal marquee.
- **Visual:** "UPLOAD IN —" repeating with platform glyphs between.
- **Type:** Space Mono uppercase 14–18px, tracking-widest.
- **Animation:** CSS `@keyframes scroll` 30s linear infinite (paused on hover).
- **Icons:** Custom SVG platform glyphs.
- **Copy:** `UPLOAD IN ▸ TIKTOK ▸ YOUTUBE SHORTS ▸ INSTAGRAM REELS ▸ FACEBOOK REELS ▸`

### 5.3 AI Workflow (4-step pipeline)
- **Layout:** 4-column grid (`md:grid-cols-4`), each card is a "step", connected by hand-drawn arrows on desktop.
- **Visual:** Numbered step cards (`01` `02` `03` `04`) with brand-color accents (yellow, orange, purple, lime).
- **Type:** Step number — `text-7xl font-black`. Step name — `text-xl font-black`. Description — `text-sm font-medium`.
- **Animation:** None. Static cards.
- **Icons:** Lucide — `Sparkles`, `Wand2`, `CalendarClock`, `Send`.
- **Interaction:** `hover-lift` on each card.
- **Copy:**
  - 01 — **Find the trend** — *AI scans platforms for what's exploding in your niche.*
  - 02 — **Generate the content** — *Hook, caption, hashtags, CTA — written per platform.*
  - 03 — **Schedule the drop** — *Pick a slot or let AI pick the best one.*
  - 04 — **Publish everywhere** — *YouTube, TikTok, Reels, Facebook — natively, in one click.*

### 5.4 Features Grid (Bento)
- **Layout:** Asymmetric bento — 6 cards, mixed sizes (`col-span-2 / 1`, `row-span-2 / 1`).
- **Visual:** Each card has a colored corner block with the feature icon. Thick ink border. Hard shadow.
- **Type:** Feature title `text-2xl font-black`. Description `text-base`.
- **Animation:** Hover lift.
- **Icons:** Lucide — `Layers`, `TrendingUp`, `CalendarClock`, `LineChart`, `Bot`, `Link2`.
- **Copy:** See Phase 3.7 above.

### 5.5 Dashboard Showcase
- **Layout:** Centered, full-width image card with offset annotation cards floating around it on desktop.
- **Visual:** A "browser frame" mockup with the dashboard rendered inside (mocked stats). Three annotation cards float on top with hand-drawn arrows.
- **Type:** Section eyebrow `[ THE DASHBOARD ]`. H2 *"One screen. Every platform."* Annotation labels in mono.
- **Animation:** Hover lift on the annotation cards.
- **Interaction:** None — pure showcase.
- **Copy:** *"Stats update live. Content moves through the queue. Trends pile up. Everything is one click away."*

### 5.6 Multi-Platform Publishing
- **Layout:** Centered diagram. One source clip on the left → arrow → 4 platform cards on the right.
- **Visual:** Source clip card (cream, ink border). Four target cards stacked or fanned. Animated dashes on the connecting arrow.
- **Type:** Section title *"One clip → four destinations."*
- **Animation:** Marquee dashes on the connector line (CSS).
- **Icons:** Custom platform glyphs per destination card.
- **Copy:** *"Native publishing. Per-platform captions. Per-platform formats. Per-platform timing. One upload."*

### 5.7 AI Trend Analytics
- **Layout:** 3-card row of mock trend cards (real shape from `TrendIdea` type).
- **Visual:** Each card: keyword chip, trend score badge (`HIGH`/`MED`), competition badge, hook headline, hashtag chips, recommended-time pill.
- **Type:** Hook in `font-black text-xl`. Mono labels for metadata.
- **Animation:** Hover lift + corner sparkle on hover.
- **Icons:** `Flame`, `Target`, `Clock`, `Hash`.
- **Copy:** Section title *"Tomorrow's trends, today."*

### 5.8 Creator Workflow Automation
- **Layout:** Two-column. Left — agent dialog UI mock. Right — outcome timeline (scheduled posts).
- **Visual:** Chat-bubble style agent messages with mono labels. Timeline shows scheduled drops with platform pills.
- **Type:** Agent labels in mono, content in sans.
- **Animation:** None.
- **Icons:** `Bot`, `CheckCircle2`, `Clock`.
- **Copy:** *"Tell an agent your goal. It builds the schedule, writes the captions, and queues the drops."*

### 5.9 Testimonials / Social Proof
- **Layout:** Stat strip (4 metrics) above 3 testimonial cards.
- **Visual:** Stat cards — big numbers in ink, mono labels. Testimonial cards — quote in display, name + role in mono, optional rotated sticker.
- **Type:** Stats `text-5xl font-black`. Quotes `text-lg italic medium`.
- **Animation:** Hover lift.
- **Copy stats:** `12K+ Creators` · `4 Platforms` · `60s Avg time-to-publish` · `99.97% Uptime`
- **Quotes (illustrative):**
  - *"Replaced four tabs and a spreadsheet. I post 3x more clips."* — Jess, Creator
  - *"Our clipper team runs 80 accounts on Upload in."* — Marco, Agency Lead
  - *"The trend analyzer pays for itself in a week."* — Priya, Solo Creator

### 5.10 Final CTA
- **Layout:** Full-bleed yellow block, ink border top + bottom, centered text.
- **Visual:** Giant headline + single CTA. Optional rotated "no signup" sticker.
- **Type:** H2 `text-5xl md:text-7xl font-black`.
- **Animation:** None.
- **Copy:** *"Stop uploading. Start *Upload in.*"* · CTA `Try the demo →`

### 5.11 Footer
- **Layout:** 4-column on desktop (Brand · Product · Resources · Legal). Stacked on mobile.
- **Visual:** Ink-on-cream. Top border 3px ink. Marquee strip at bottom: `UPLOAD IN ▸ UPLOAD IN ▸`.
- **Type:** Mono uppercase tags, sans body.
- **Copy:** Standard SaaS footer + creator-friendly tone.

---

## Phase 6 — Design System

### 6.1 Typography System
| Style | Font | Weight | Size | Tracking |
|---|---|---|---|---|
| Display XL | Space Grotesk | 900 | 72–96px | -0.04em |
| Display L | Space Grotesk | 900 | 48–72px | -0.03em |
| H2 | Space Grotesk | 900 | 36–56px | -0.02em |
| H3 | Space Grotesk | 700 | 22–28px | -0.01em |
| Body | Space Grotesk | 500 | 16–18px | 0 |
| Tag (mono) | Space Mono | 700 | 10–11px | 0.2em |
| Stat | Space Grotesk | 900 | 48–64px | -0.02em (tabular-nums) |

### 6.2 Spacing System
8px base. Scale: `2 / 4 / 8 / 12 / 16 / 24 / 32 / 48 / 64 / 96 / 128`.
Section vertical padding: `py-20 md:py-28 lg:py-32`.

### 6.3 Border System
- All meaningful surfaces — `border-3 border-neo-border`.
- Sub-elements (badges, tags) — `border-2`.
- Never `border-1` on a primary surface.

### 6.4 Shadow Rules
| Use case | Shadow |
|---|---|
| Default card | `4px 4px 0 0 #1a1a1a` |
| Button | `3px 3px 0 0 #1a1a1a` |
| Hover (lift) | `6px 6px 0 0 #1a1a1a` + translate(-2px,-2px) |
| Press | `2px 2px 0 0 #1a1a1a` + translate(2px,2px) |
| Floating sticker | `5px 5px 0 0 #1a1a1a` |
| Brand-tinted (highlight) | `4px 4px 0 0 var(--color-brand-*)` |

Never blur. Never multi-layer drop shadows.

### 6.5 Button Styles
- **Primary** (`.btn-primary`) — yellow + ink + hard shadow.
- **Secondary** (`.btn-neo`) — white + ink + hard shadow.
- **Ghost** — transparent + ink underline on hover.
- All buttons: 3px border, 8px radius, 14–16px font, font-black, uppercase optional for nav buttons.

### 6.6 Card Styles
- Default `.neo-card`: white surface, 3px ink border, 8px radius, 4×4 ink shadow.
- Tinted variants: yellow / lime / pink / purple / cyan / orange backgrounds, all with ink borders.
- Sticker cards: rotated -6° to +12°, slightly smaller, with mono label.

### 6.7 Hover Interactions
- Cards lift (`hover-lift` utility already in `index.css`).
- Buttons lift + shadow grows.
- Links — ink underline grows from 0 to full width over 200ms.
- No color changes on hover (Neo Brutalism stays high-contrast).

### 6.8 Animation Style
- Pure CSS only on landing.
- 150–220ms standard duration.
- Cubic bezier `(0.23, 1, 0.32, 1)` for lifts.
- Marquee = `linear infinite`.
- Pulse for live indicators (`animate-pulse`).

### 6.9 Grid System
- 12-column max-width container `max-w-7xl mx-auto px-6 md:px-8`.
- Bento section uses CSS grid with explicit `grid-template-rows`.
- Asymmetric layouts always have a balancing element.

### 6.10 Color Usage Rules
- One **dominant** brand color per section. Don't mix all six in one block.
- CTA = yellow. AI = purple. Trend = pink. Live = orange. Success = lime. Data = cyan.
- Backgrounds: cream (default), white (cards), yellow (only for CTA blocks).
- Never use brand color for body text. Only for accents and surfaces.

### 6.11 Component Consistency Rules
- Every interactive surface has the lift-and-press behavior.
- Every section has an eyebrow mono tag.
- Every card has a corner accent (color block or icon).
- Every screenshot mock is wrapped in a thick-ink frame.

---

## Phase 7 — Technical Requirements

### 7.1 Performance Targets
- LCP < 2.0s on 4G mobile.
- No JavaScript on the marketing page beyond React hydration + a single marquee CSS animation.
- No `motion` / Framer Motion on landing.
- All images: lazy loaded, `loading="lazy"`, explicit `width`/`height`.
- CSS-only animations.

### 7.2 Bundle Strategy
- Landing page is the **default chunk** (root route `/`).
- Dashboard `<AppShell />` is **lazy-loaded** so first-paint of the marketing page doesn't pull in `motion`, `recharts`, `googleapis`, `@google/genai`, etc.
- This is the biggest single perf win available.

### 7.3 Stack
React 19 · TypeScript 5.8 · Vite 6 · TailwindCSS 4 · Space Grotesk + Space Mono · lucide-react.
No new dependencies added for the landing.

### 7.4 SEO Structure
- Semantic HTML: `<header>`, `<main>`, `<section>`, `<footer>`.
- One `<h1>` per page (the hero).
- `<title>`, `<meta name="description">`, OpenGraph + Twitter cards in `index.html`.
- Aria-labels on icon-only buttons.
- `lang="en"` on `<html>`.

### 7.5 Deployment Notes (Vercel)
- `vite build` outputs to `dist/`.
- Static landing page hydrates on `/`.
- The Express server (`server.ts`) handles app-side concerns — Vercel can run it as a serverless function or keep it on Railway as today.
- No environment variables needed for the landing itself.

---

## Phase 8 — Final UI Generation Notes

### 8.1 Project Structure (delta from current)
```
src/
  landing/
    Landing.tsx                    # composition root, lazy-loaded
    components/
      Logo.tsx
      PlatformIcon.tsx             # custom SVG glyphs for the 4 platforms
      Tag.tsx                      # uppercase mono pill
```

### 8.2 Routing
- `/` → `<Landing />` (public marketing)
- `/app/*` → `<AppShell />` (dashboard, demo mode, etc.)
- `/terms`, `/privacy` → unchanged

All in-app `navigate('/...')` calls and `<Link to="/...">` references are migrated to `/app/...`.

### 8.3 SEO Meta in `index.html`
- Title: *Upload in — One drop. Four platforms. Trend always.*
- Description: *The creator OS for short-form. Publish to TikTok, YouTube Shorts, Instagram Reels and Facebook Reels with AI agents handling captions, hashtags, scheduling and trends.*
- OG image: `/og.png` (1200×630, can be added later).

### 8.4 Reusable Components
- `<Logo />` — wordmark with the icon block, sized variants.
- `<PlatformIcon name="tiktok|youtube|instagram|facebook" />` — brand-accurate SVG.
- `<Tag>` — uppercase mono pill with optional icon.

### 8.5 Performance Optimization Notes
- Landing renders zero `motion` imports.
- Dashboard chunk is split via `React.lazy(() => import('./components/layout/DashboardLayout'))`.
- The footer marquee uses `transform: translate3d` for GPU compositing.
- No web-fonts beyond the two already loaded.

### 8.6 What ships in this PR
- `docs/BRANDING.md` (this document)
- `src/landing/` (Landing page + components)
- Routing changes (`App.tsx`, `Sidebar.tsx`, `DashboardLayout.tsx`, page-level `navigate()` updates)
- `index.html` SEO meta

### 8.7 What is intentionally **not** in this PR
- New images / hero photography — the dashboard mock is rendered with HTML/CSS so no asset pipeline needed.
- Framer Motion entrance animations — pure CSS only, per the brief.
- A pricing page — out of scope; will live at `/pricing` later.
- Email capture — the primary CTA is "Try the demo" not "Join waitlist", per the strategy.

---

*End of brand system. Ready to build.*

# xalzeroph.github.io

Personal research and engineering site for **Zihan Xu / Xalzeroph**.

## Shared live profile model

The site now separates **live facts** from **curated editorial meaning**.

Live authority:

`Xalzeroph/Xalzeroph/profile-data.json`
→ hourly hash-based GitHub Actions sync
→ local `assets/data/profile-live.js`
→ Home / Archive renderers.

`assets/data/profile-live.js` is generated. Do not edit it by hand.

It currently carries:

- GitHub identity and public social links;
- repository URLs and live repository facts;
- current / previous contribution summaries;
- public collaboration evidence;
- language mix;
- research signals from the canonical profile model;
- ORCID publications;
- releases and tracked star history.

The sync runs at minute 37 each hour, after the Profile README authority checks at minute 17. If `snapshotHash` is unchanged, the workflow performs no commit.

The website keeps a separate editorial layer in `assets/data/editorial.js` for information that should not oscillate with repository metadata:

- durable research axes;
- research domains;
- bilingual research questions and summaries;
- curated flagship-project positioning;
- long-form experience / writing / talks that are not supplied by a canonical public authority.

Runtime merge rules:

- live GitHub / ORCID facts override stale URLs and public identity facts;
- curated bilingual descriptions and taxonomy remain authoritative for narrative meaning;
- ORCID works automatically populate Archive Publications;
- no runtime cross-origin request is needed because the canonical snapshot is copied into the site repository ahead of deployment.

This gives both the Profile README and GitHub Pages one factual data authority while preserving separate renderers and editorial composition.


### Canonical NOW projection

`assets/data/profile-live.js` is now live-model **version 2** and records the upstream `profile-data.json` schema version.

It projects `now` directly from the Profile repository:

- `now.building` — canonical latest source-repository work;
- `now.shipping` — canonical latest release;
- `now.contributing` — canonical latest external public PR activity.

The GitHub Pages Hero renders those exact objects as a compact live workbench. It does not infer its own "latest" state from repository, release, or collaboration arrays.

The sync fast path requires all three conditions before it can no-op:

1. snapshot hash unchanged;
2. local live-model version is 2;
3. local source-schema version matches the upstream canonical schema.

This prevents a schema upgrade from being silently skipped when the underlying repository facts happen to have the same snapshot hash.

Real Chromium visual audit checks that Hero NOW chips match canonical NOW count and URLs in desktop/mobile and English/Chinese cases.

## Identity authority

The GitHub profile README is the semantic authority for the public identity layer.

Core signature:

> Questions become models. Models become code. Reality tests both.

Current focus:

> Open-source systems research, mathematical modeling, and reliable engineering.

The homepage must not collapse the overall identity into one current subfield such as agent systems. AI agents, memory, multimodal intelligence, embodied intelligence, quantitative systems, and research infrastructure are project/research lanes under a broader systems + modeling + engineering identity.

## Research taxonomy

The site uses a three-layer research model.

### 1. Durable research axes

- Systems
- Modeling
- Intelligence
- Engineering

These are long-lived capability axes and should change rarely.

### 2. Concrete research domains

- Agent Systems
- Quantitative Systems
- Embodied Intelligence
- Multimodal Intelligence
- Memory & Self-Evolution
- Scientific Infrastructure

Domains live in `assets/data/editorial.js` and are rendered automatically on both Home and Archive. Each domain declares its related durable-axis slugs, so the taxonomy is encoded rather than implied. They may expand over time without redefining the overall identity.

### 3. Projects

Projects declare their related domain slugs. This powers project coverage counts on Home and domain filtering in Archive. The current flagship projects remain deliberately small in number even when the archive grows.

The relationship is therefore:

`Research axes → Research domains → Projects`

The homepage also renders a data-driven **Project × Domain Map** for featured projects. This is a visual coverage matrix rather than another prose section: research domains form columns, flagship projects form rows, and linked domain relationships are marked directly from `project.domains`.

### Curated projects vs live repository index

The Archive intentionally exposes two different layers:

- **Projects** — curated editorial objects from `assets/data/editorial.js`. They carry bilingual positioning, research-domain relationships, project type, state, and selected narrative.
- **Repositories** — a zero-maintenance factual index from `assets/data/profile-live.js`. Every public source repository from the canonical Profile model appears automatically with repository URL, description, language, Stars, Forks, topics, and recent-push date.

A new GitHub repository therefore appears in Archive without a site edit, but it does **not** automatically become a curated Project and is not assigned invented research domains.

Search spans both layers. Project category/domain filters intentionally hide the generic repository index so editorial taxonomy and raw repository facts never become conflated.

## Product model

The site is designed as two layers rather than one endlessly growing homepage:

1. **Curated Home** — identity, research thesis, four research lanes, a deliberately small set of flagship projects, method, and about.
2. **Growing Archive** — a searchable, filterable long-term index for curated projects, the automatic public-repository index, experience, publications, writing, and talks.

The homepage should stay selective even as the body of work grows. The promotion rule is:

`Archive first → prove importance → mark featured → surface on Home`

New work enters the archive first. Only unusually important milestones should be promoted to the homepage.

## Visual system

- Absolute monochrome: pure white, pure black, and neutral gray.
- X / 0 / ∞ identity language: unknown → zero → infinity, with X / ZERO / ALEPH as the explicit name-construction motif.
- A compact six-step type scale rather than many one-off text sizes.
- Diagrammatic research and project visuals to prevent text-wall density.
- Editorial spacing, restrained motion, and strong section boundaries.
- English / Chinese switching with persisted user preference.
- Browser-language default: Chinese systems use Chinese; all other languages fall back to English.
- Light / dark theme with persisted user preference.
- Reduced-motion, higher-contrast, forced-colors, keyboard, and no-JavaScript fallbacks.

## Content architecture

### Add public profile links

Public identity links live in `profile.links`. GitHub and ORCID are the current entries. Future Google Scholar, DBLP, CV, institutional, or other verified public links should be added there rather than hard-coded into multiple pages.

Each link supports:

```js
{
  slug: "scholar",
  label: { en: "Google Scholar", zh: "Google Scholar" },
  url: "https://...",
  rel: "me",
  primary: false,
  about: true
}
```

The Hero remains curated; About can grow from the full verified link registry.



`assets/data/editorial.js` is the long-term content registry.

Current structured collections:

- `researchAxes`
- `researchDomains`
- `projects`
- `experience`
- `publications`
- `writing`
- `talks`

Empty collections are automatically hidden on the archive page. Project filter buttons are generated from data, and archive search spans projects plus every populated long-term collection. This means future career growth does not require publishing placeholder sections or redesigning the homepage.

Items in `experience`, `publications`, `writing`, or `talks` can set `featured: true`. Featured items automatically appear in the homepage milestone surface; when there are none, that entire section remains hidden.

### Add a project

Append an object to `projects`:

```js
{
  slug: "project-slug",
  title: "Project Name",
  url: "https://github.com/...",
  category: "research", // any category registered in projectCategories
  domains: ["agents", "science"], // researchDomains slugs
  featured: false,
  code: "ABC",
  state: { en: "Open source", zh: "开源" },
  label: { en: "Short type", zh: "简短类型" },
  description: { en: "One sentence.", zh: "一句话。" },
  tags: {
    en: ["Tag A", "Tag B"],
    zh: ["标签 A", "标签 B"]
  }
}
```

The archive will render and search it automatically. Do not add every new repository to the homepage.

### Add future experience / publications / writing / talks

The archive renderer accepts items with common fields such as:

```js
{
  slug: "stable-deep-link",
  period: "2028–2030",
  sort: 2030, // optional explicit ordering; otherwise date/year/period is used
  title: { en: "Role or work", zh: "经历或成果" },
  organization: { en: "Organization", zh: "机构" }, // venue / role / meta are also supported
  description: { en: "Short description.", zh: "简短描述。" },
  tags: {
    en: ["Research", "Systems"],
    zh: ["研究", "系统"]
  },
  url: "https://...", // optional
  featured: false
}
```

When a collection becomes non-empty, its section and navigation entry appear automatically. Items sort newest-first from `sort`, `date`, `year`, or the first year in `period`. Stable `slug` values create deep-link targets such as `#publications-paper-name`. Add `featured: true` only when an item deserves homepage prominence.

## Files

- `index.html` — curated homepage.
- `archive.html` — scalable archive shell.
- `assets/data/profile-live.js` — generated canonical live-profile snapshot from the Profile repository.
- `assets/data/editorial.js` — curated bilingual editorial/taxonomy registry.
- `scripts/sync-profile-live.mjs` — hash-based GitHub-native canonical data synchronizer.
- `assets/scripts/locale.js` — shared locale authority for URL, persisted preference, browser detection, and English fallback.
- `assets/scripts/archive.js` — archive rendering, filtering, search, language, and theme state.
- `assets/styles/archive.css` — archive-specific visual system.
- `assets/styles/site.css` — shared homepage and design system.
- `assets/scripts/home.js` — homepage theme, language, command palette, motion, navigation, and archive gateway.
- `404.html` — bilingual monochrome fallback page.
- `favicon.svg` / `site.webmanifest` — identity and install metadata.
- `robots.txt` / `sitemap.xml` — crawl metadata.
- `.nojekyll` — plain static GitHub Pages deployment.
- `scripts/validate-site.mjs` — zero-dependency structural/data integrity validator.
- `scripts/visual-audit.mjs` — real-Chromium responsive rendering and overflow/console audit.
- `.github/workflows/site-integrity.yml` — CI gate for the static site contract.
- `.github/workflows/visual-audit.yml` — desktop/mobile/light/dark/Chinese visual capture and rendering gate.

## Local preview

```bash
python -m http.server 8000
```

Then open `http://localhost:8000`.

## Quality gates

Every meaningful site change is expected to satisfy two complementary gates:

1. **Site Integrity** — validates structured data, bilingual fields, taxonomy references, project-domain relationships, script syntax, CSS brace structure, DOM IDs, internal anchors, language fallback behavior, sitemap coverage, branding invariants, and no-JavaScript fallbacks.
2. **Visual Audit** — opens the actual static site in Chromium at desktop and mobile sizes, captures English/Chinese and light/dark surfaces, checks for horizontal overflow, JavaScript console/page errors, and confirms that dynamic research/project surfaces render non-empty.

The visual workflow uploads full-page screenshots plus `visual-audit.json` as a GitHub Actions artifact for inspection.

## Rendering and degradation

The site remains framework-free. Structured content is rendered with small vanilla-JavaScript renderers, while critical identity, navigation, flagship project shells, and explicit `<noscript>` fallbacks remain available without JavaScript.

Archive filtering supports:

- free-text search
- project categories
- research-domain filtering
- shareable `?q=<query>`, `?category=<category>`, and `?domain=<slug>` states
- browser back/forward restoration of archive state
- bilingual labels

## Design revision

V17 turns the current architecture into a more durable editorial system rather than continuing to layer portfolio components.

Key changes:

- Mobile is treated as an independent composition: Selected Work stacks cleanly, the dense Project × Domain matrix stays desktop-only on Home, and research domains use a compact mobile mosaic.
- The public brand is consistently **Xalzeroph**. Small icon surfaces use a single `X`; legacy `XZ` marks are forbidden by integrity checks.
- Research remains fully encoded as `axes ↔ domains ↔ projects`, with domain coverage visualized on Home and filterable in Archive.
- Public identity links live in `profile.links`, so future verified Scholar / DBLP / CV / institutional links can be added once without rewriting multiple pages.
- Experience / Publications / Writing / Talks support stable slugs, automatic chronological sorting, optional organization / venue / role / tags, bilingual copy, and `featured` promotion to Home.
- Archive search, project categories, and research-domain views are shareable through URL state and restore correctly through browser history.
- Obsolete Research Card / Principle Card / Hero Alias CSS has been removed; CI prevents those retired component selectors from returning.
- The editorial readability floor is slightly higher for supporting prose while index/coordinate typography remains intentionally small.
- Two automated gates protect the site: zero-dependency **Site Integrity** plus real-Chromium **Visual Audit** across desktop/mobile, light/dark, English/Chinese, and shareable Archive states.


## Locale routing

`assets/scripts/locale.js` is the single locale authority for both the curated homepage and the archive.

Resolution order:

1. a supported URL override such as `?lang=en` or `?lang=zh`;
2. a previously selected language stored in `localStorage`;
3. the visitor's primary browser language.

Only English and Simplified Chinese are supported. `zh-*` resolves to Chinese, `en-*` resolves to English, and every other browser language falls back to English.

The resolver runs before the stylesheets so the initial document language is stable before first paint. A manual language switch updates the root language state, persists the visitor preference, writes the shareable `?lang=` URL state, and emits a single locale-change event consumed by the homepage/archive renderers. Browser `languagechange` is honored only while the current language still comes from automatic browser detection; an explicit URL or visitor choice has precedence.

The site publishes `hreflang="en"`, `hreflang="zh-CN"`, and `hreflang="x-default"` alternates. Chromium visual regression coverage includes both `zh-CN → zh` automatic detection and a non-supported locale such as `fr-FR → en` fallback.


## Engineering

[Architecture](docs/ARCHITECTURE.md) · [Development](docs/DEVELOPMENT.md) · [Operations](docs/OPERATIONS.md) · [Performance](docs/PERFORMANCE.md) · [Licensing](THIRD_PARTY_NOTICES.md)

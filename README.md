# xalzeroph.github.io

Personal research and engineering site for **Zihan Xu / Xalzeroph**.

## Product model

The site is designed as two layers rather than one endlessly growing homepage:

1. **Curated Home** — identity, research thesis, four research lanes, a deliberately small set of flagship projects, method, and about.
2. **Growing Archive** — a searchable, filterable long-term index for projects, experience, publications, writing, and talks.

The homepage should stay selective even as the body of work grows. The promotion rule is:

`Archive first → prove importance → mark featured → surface on Home`

New work enters the archive first. Only unusually important milestones should be promoted to the homepage.

## Visual system

- Absolute monochrome: pure white, pure black, and neutral gray.
- X / 0 / ∞ identity language: unknown → structure → evidence.
- A compact six-step type scale rather than many one-off text sizes.
- Diagrammatic research and project visuals to prevent text-wall density.
- Editorial spacing, restrained motion, and strong section boundaries.
- English / Chinese switching with persisted user preference.
- Browser-language default: Chinese systems use Chinese; all other languages fall back to English.
- Light / dark theme with persisted user preference.
- Reduced-motion, higher-contrast, forced-colors, keyboard, and no-JavaScript fallbacks.

## Content architecture

`site-data.js` is the long-term content registry.

Current collections:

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
  featured: false,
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
  period: "2028–2030",
  title: { en: "Role or work", zh: "经历或成果" },
  description: { en: "Short description.", zh: "简短描述。" },
  url: "https://..." // optional
}
```

When a collection becomes non-empty, its section and navigation entry appear automatically. Add `featured: true` only when an item deserves homepage prominence.

## Files

- `index.html` — curated homepage.
- `archive.html` — scalable archive shell.
- `site-data.js` — structured content registry.
- `archive.js` — archive rendering, filtering, search, language, and theme state.
- `archive.css` — archive-specific visual system.
- `styles.css` — shared homepage and design system.
- `script.js` — homepage theme, language, command palette, motion, navigation, and archive gateway.
- `404.html` — bilingual monochrome fallback page.
- `favicon.svg` / `site.webmanifest` — identity and install metadata.
- `robots.txt` / `sitemap.xml` — crawl metadata.
- `.nojekyll` — plain static GitHub Pages deployment.

## Local preview

```bash
python -m http.server 8000
```

Then open `http://localhost:8000`.

## Design revision

V10 turns the site from a static portfolio into a durable personal publishing architecture. The homepage remains a curated high-signal surface; `archive.html` becomes the growing index. V10.1 adds data-driven project categories, full-archive search, and automatic homepage promotion for featured milestones. Future repositories, stronger career milestones, publications, writing, and talks are additive rather than redesign triggers.

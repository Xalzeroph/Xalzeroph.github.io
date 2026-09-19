# xalzeroph.github.io

Personal research and engineering homepage for **Zihan Xu / Xalzeroph**.

## Design direction

- Research identity first; projects support the identity rather than define it.
- Distinctive X/Z visual language built around unknown → zero → infinity.
- Editorial typography, asymmetric grids, restrained motion, and warm monochrome surfaces.
- Static HTML/CSS/JS: fast, durable, auditable, and easy to deploy on GitHub Pages.
- Responsive, keyboard-accessible, dark/light theme, reduced-motion support, and graceful no-JavaScript fallback.
- No analytics, tracking, UI framework, remote font dependency, or runtime package dependency.
- Structured metadata for search engines and academic identity via Schema.org, GitHub, and ORCID.

## Interaction system

- Sticky glass header with section-aware navigation.
- Scroll progress indicator.
- Staggered viewport reveals.
- Slow orbital hero motion plus fine-pointer parallax.
- Layout-stable hover interactions for research cards and three flagship project panels.
- Fine-pointer project spotlight and geometric project sigils for Noetrium, AnchorBell, and Charterion.
- Command palette (`Cmd/Ctrl + K`) and keyboard navigation.
- Motion automatically collapses under `prefers-reduced-motion`.

## Structure

- `index.html` — single-page research profile.
- `styles.css` — responsive visual system, motion, and theme definitions.
- `script.js` — theme, command palette, scroll state, active navigation, reveal, and parallax behavior.
- `favicon.svg` / `site.webmanifest` — identity and install metadata.
- `404.html` — GitHub Pages fallback page.
- `robots.txt` / `sitemap.xml` — crawl metadata.
- `.nojekyll` — serve the repository as a plain static site.

## Local preview

```bash
python -m http.server 8000
```

Then open `http://localhost:8000`.

## Deployment

The repository should be named exactly `Xalzeroph.github.io` and published from the root of the `main` branch. GitHub normally activates the user site automatically once the repository exists and contains `index.html`.

## Design revision

V9 makes the hero more visual and less textual. The right-side X/0/∞ system is larger, the former manifesto becomes a diagrammatic Question → Model → Code → Reality flow, and project/method visuals gain restrained motion. Language initialization now follows the browser language only for Chinese vs. non-Chinese users: Chinese systems default to Chinese, every other system defaults to English, and an explicit user choice always overrides the system default.

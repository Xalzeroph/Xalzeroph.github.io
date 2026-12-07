# Architecture

Native static GitHub Pages portfolio. Public routes remain `/`, `/archive.html`,
`/arcade.html` and the custom 404 page.

| Path | Responsibility |
| --- | --- |
| Root HTML documents | Public routes and semantic structure |
| `assets/scripts/` | Locale state, page behavior and interactive rendering |
| `assets/styles/` | Shared visual system and page-specific styling |
| `assets/data/editorial.js` | Curated bilingual research and identity |
| `assets/data/profile-live.js` | Generated canonical public data |
| `scripts/` | Acquisition, integrity and browser QA |
| `.github/workflows/` | Synchronization and quality checks |

The profile repository owns factual data. Editorial content remains local.
The initial view consumes embedded data instead of a live metadata API.
Spatial assets may be retrieved from the recorded upstream revision.
Native Pages publication is retained without a duplicate site build.

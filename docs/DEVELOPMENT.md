# Development

Use Node.js 22 and pnpm as pinned in package.json. The browser runtime
has no installed package dependencies; the lockfile has an empty importer.

```sh
pnpm install --frozen-lockfile
pnpm run check
pnpm run site:serve
```

The check command discovers JavaScript sources, checks syntax and invokes
the existing site validator. Browser QA uses the pinned Playwright version
in the visual-audit workflow. Keep shared locale behavior in its existing
authority. Modify editorial data in assets/data/editorial.js; never hand-edit
assets/data/profile-live.js. Account-level community files are inherited.

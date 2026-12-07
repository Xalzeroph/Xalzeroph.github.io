# Development

Use Node.js 22 and pnpm as pinned in package.json. The browser runtime
has no installed package dependencies. Browser QA uses the locked
Playwright development dependency.

```sh
pnpm install --frozen-lockfile
pnpm run check
pnpm run site:serve
```

The check command discovers JavaScript sources, checks syntax and invokes
the existing site validator. Browser QA uses the pinned Playwright version
in pnpm-lock.yaml. Run `pnpm run site:qa:install` once and
`pnpm run site:qa` against the running site. Keep shared locale behavior in its existing
authority. Modify editorial data in assets/data/editorial.js; never hand-edit
assets/data/profile-live.js. Account-level community files are inherited.

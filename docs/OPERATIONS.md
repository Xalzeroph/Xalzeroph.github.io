# Operations

The scheduled writer starts from latest main. An unchanged source revision
skips further acquisition unless forced. All acquired profile and spatial
inputs use one immutable upstream revision. Changed projections are
validated and committed as a child of the observed main. An explicit
reference lease rejects stale candidates or branch deletion; later
scheduled runs reconcile again.

GitHub Pages serves the existing root documents and assets. Integrity
and visual audit cancel superseded runs within each ref group. A visit
does not initiate background source collection.

Browser audit uses a frozen pnpm install and full action commit identities.
The independent integrity and data synchronization jobs need no installed
browser tooling. See [Playwright CI](https://playwright.dev/docs/ci) and
[GitHub Actions secure use](https://docs.github.com/en/actions/reference/security/secure-use).

The synchronization entry point parses the generated model once and checks its
actual source revision and projection version. Generated browser data uses
compact JSON; secondary rate-limit response bodies prevent anonymous fallback.

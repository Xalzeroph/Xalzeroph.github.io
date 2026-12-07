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

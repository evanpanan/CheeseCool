# Bounded graph and material-list performance

This change optimizes the currently loaded graph. It does not load the entire library into the browser or raise the existing graph limits. Full-library search continues to use the server's authoritative results.

## Relationship invariants

`network-tag-links.ts` groups records with equivalent normalized tag sets. It computes the same inverse-frequency score, respects original record order on ties, and adds at most two inferred tag links per node. Saturated nodes leave the active candidate lists. Existing semantic/manual links are retained; inferred tag links remain explicitly marked `kind: tag`.

The independent exhaustive implementation in `tests/network-tag-links.test.ts` verifies identical ordered output across 150 seeded datasets, including overlapping tags, ties, isolated records and existing edges. A separate 10,000-record fixture verifies deterministic results and degree limits; it is not a claim that rendering 10,000 nodes is supported.

## Interaction invariants

- Canvas metadata and adjacency indexes rebuild on each graph replacement, dropping removed records and connections.
- The list caches its scope until the graph, search IDs/ranking, query, category or related-node preview changes.
- Unchanged state, theme and detail selection update selection attributes without replacing list rows. Focus, scroll and pagination remain intact.
- Metadata refresh invalidates rendered rows while retaining the current page when membership/order is unchanged.
- Pagination limits the DOM to 30 rows. Share/AI actions still use the complete current scope, not the displayed page.

## Verification

Run `npm run verify:large-library` for the production canvas/list runtime at 320, 390 and 1280 pixels with 2,000 synthetic records. It checks stable rows/focus/scroll, full-scope sharing, updated manual titles and bounded DOM size. `verify:workspace` and `verify:recipient` cover real React/iframe round trips with fixture APIs, without production data writes.

In this agent environment, Node's enabled process snapshots caused the sequential JSDOM share-management test process to exit without an assertion failure. All 12 cases passed both in-process and with snapshots disabled. The full regression verification uses `node --no-node-snapshot --import tsx --test tests/*.test.ts`; the product and default package test script do not require this environment-specific option.

An isolated local comparison on 2026-12-12, using one common tag plus ten repeating categories, reduced `buildNetwork` from about 2,038 to 42 ms for 2,000 records, and from about 6,610 to 126 ms for 4,000. These are synthetic single-process measurements, not production load times or latency guarantees. Concurrent build/test workloads vary substantially.

## Remaining scale work

Distinct tag combinations can still require many comparisons. This is an exact optimization, not approximate nearest-neighbor search. The next scale step is a server-paginated full-library browsing model plus bounded graph projections and explicit scope counts; raising browser node limits alone is not a solution for hundreds of thousands of records. Search/share/import membership policies must remain consistent when introducing that model.

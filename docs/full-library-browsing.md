# Full-library browsing

The signed-in workspace's unfiltered **资料 → 全部芝士** view now requests server pages. Search results, category views, imported constellations and public snapshots retain their existing exact memberships. The graph limit is unchanged; opening an older record adds only that record to the current graph instead of appending every visited page.

## API and data boundaries

`GET /api/library` reads at most 31 metadata records to return a page of 30 and its continuation. It explicitly restricts `user_id` and excludes deleted records, in addition to existing RLS. It does not read source bodies, notes, assets or published share snapshots. Responses and errors use `private, no-store`.

Continuation cursors contain a cutoff, the boundary's original timestamp and its UUID. The sort order is `(created_at DESC, id DESC)`, including PostgreSQL microsecond precision. A bounded date predicate allows the existing owner/date index to restrict deep-page reads; no offset or exact full-library count is requested. Previous pages use the reverse ordering and restore descending display order. New normal captures after the cutoff appear after **刷新**, keeping a continuation from shifting as captures arrive. This is not a database transaction snapshot: deletion and edits remain visible.

Cursors are positions, not authorization. They can be inspected or modified by a client; session ownership and RLS remain the security boundary. Malformed dates, identifiers, cursor sizes and directions are rejected before queries.

## UI and navigation

The list shows a page number and the current page's item count, without misrepresenting that count as the total library size. A failed next page does not display old records under a new page number. It provides retry and a first-page reset. The host cancels superseded requests and the canvas rejects outdated response IDs.

Only the current page's metadata is retained by the bridge. Navigation persistence stores the cursor, direction, page, scroll and selected ID, never record contents. An older selected record is reauthorized through the private API before restoring its details. Returning from source reading and reloading retain that page and selection. Missing/deleted selections do not prevent the page itself from restoring.

Full-library **分享** opens the existing all-library sharing flow. **复制给 AI** uses the existing `{kind: 'all'}` export. Neither action substitutes the current page's 30 IDs. Existing share/export limits, note protection, link revocation and import policies remain authoritative.

## Checks and remaining scale work

`npm run verify:library` exercises 320, 390 and 1280 pixels with fixture APIs: page failure/retry, an older record outside the initial graph, reading/return/reload, previous-page navigation and full-library copy/share. Unit tests cover timestamp ties and precision, record isolation/deletion, manual Unicode titles, invalid cursors, bounded responses and stale updates.

No migration or historical data rewrite is required. This provides access to older materials without loading all records into the client. Server-backed category membership, graph hierarchy, very large share/export flows and production load testing remain separate work. Before claiming hundred-thousand-record latency guarantees, benchmark production-like distributions and consider a partial `(user_id, created_at DESC, id DESC)` index for undeleted records, especially bulk imports with identical timestamps.

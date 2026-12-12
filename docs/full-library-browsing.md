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

Base browsing required no migration or historical data rewrite. Tag browsing now adds a read-only invoker function and indexes; stored bookmarks remain unchanged. This provides access to older materials without loading all records into the client. Server-backed category membership, graph hierarchy, very large share/export flows and production load testing remain separate work. Before claiming hundred-thousand-record latency guarantees, benchmark production-like distributions and measure the partial owner/date/ID and tag GIN indexes added by the tag-browsing migration, especially for bulk imports with identical timestamps.

## Full-library tag filters

The list has an independent **按标签浏览** picker. A tag is allowed to span multiple graph categories; it does not replace the sidebar’s relationship-derived primary category. Raw tag spellings are discovered by a session-owned, RLS-respecting `SECURITY INVOKER` function; JS `normalizedTag()` resolves variants using the exact same trim/NFKC/lowercase semantics as existing exports. This avoids approximating Unicode casing with database locale rules. Pages use indexed array overlap/containment and quote array literals, including punctuation and backslashes. Untagged includes empty arrays and arrays containing only whitespace.

The cursor binds its tag key. Switching tags resets pagination; accepted page results immediately persist navigation, including before a rapid reload. Copy and share carry `{kind: 'tag', key}`, not page IDs, and the sharing card resolves the complete current tag count. Its three tabs, note opt-in, revocation and import policies remain intact. Existing single-share/export size limits remain in force; this release does not lift the 10,000-record material-processing limit or make very large export flows streamable.

Tag discovery refuses more than 5,000 distinct raw spellings, and a filter with more than 7,000 characters of variants fails explicitly instead of silently reducing its membership. Large-library latency guarantees, server-backed graph primary-category membership and hierarchical graph loading remain separate work.


## Bounded share preparation for large libraries

Share setup now uses exact HEAD counts rather than loading all bookmark metadata. Opening the scope picker without graph categories lazily loads the existing tag dictionary. Selecting a tag requests its complete count; selecting a graph category still uses its explicit graph membership. A full-tag choice retains that meaning even if graph categories arrive later.

`GET /api/collection-shares?mode=manage` reads only the owner's active link metadata, never bookmarks, tag dictionaries, notes or snapshot bodies. Default GET returns the total count and links; `?tag=…` also returns one selected tag count. Responses and errors remain private/no-store. Failed counts, facets, copies and link operations remain recoverable, without changing the three-tab layout or note opt-in.

Tag copy/share resolves raw Unicode variants using the same predicate as paginated browsing, enumerates only matching IDs in keyset pages of 500, then loads the selected materials. A small tag in a 50,000-record library therefore does not scan unrelated originals or fail because the entire library exceeds 10,000 records. The selected scope itself is still limited to 10,000 records, the existing 64 MiB material budget and the 16 MiB public snapshot limit. This is not streaming whole-library export. No migration or historical record rewrite is required.

Regression tests cover 50,000 unrelated records, Unicode tag variants, whitespace-only tags, matching-ID pagination, the actual selected-record limit, ownership/deletion, private cache headers, lazy facets and late graph categories. `npm run verify:large-sharing` exercises the real sharing panel at 320, 390 and 1280 pixels against fixture summaries: 50,000 total records, a 45-item tag, AI copy, public link creation, metadata-only management, copying and revocation. Existing `verify:library` covers paginated browsing and cross-page tag selection. These are correctness checks, not production latency benchmarks.

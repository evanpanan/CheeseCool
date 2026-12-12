# Streamed AI copying and workspace startup

## AI export

The private `POST /api/bookmark-export` accepts `stream: true`. Existing callers without it retain the JSON response. All requests keep the same authenticated session, origin validation, ownership and active-record checks. Streams and failures are private/no-store.

All-library and tag exports first enumerate IDs using keyset pages of 500 and a capture-time cutoff, then read current sources, personal notes, historical supplements and annotations in pulls of 50 records. The server keeps membership IDs and at most one material batch, rather than assembling all originals in one bundle. Cancellation stops subsequent pulls; an in-flight bounded database read may still finish. Tag variants use the same Unicode-aware predicate as library browsing and sharing. Explicit search/category/neighborhood scopes retain their existing exact material and edge semantics.

Global item numbers preserve cross-batch user references, evidence quotes, source versions and graph edges. Each item keeps its manual title and source title. Streaming all/tag output uses numbered sections without a separate full-library table of contents; local explicit scopes retain the existing format.

The NDJSON protocol carries `text` frames with increasing counts, a terminal `done` frame, or an `error` frame. The client checks counts, totals, UTF-8 boundaries and the terminal frame. Interrupted, malformed or oversized transfers never become successful copies or partial-text fallbacks. The existing Safari promise-backed clipboard write still starts within the click. Progress is visible while material loads; clipboard denial still offers the complete verified text.

Limits are explicit: 100,000 enumerated records, 64 MiB of final UTF-8 text, the endpoint's 120-second execution window and existing per-batch source/material safeguards. The client necessarily assembles the final string for clipboard access. This is not an unlimited-memory export, a resumable persisted job, a transactional database snapshot or a latency guarantee at 100,000 records. Membership is captured for this request; later edits are visible, and a selected record deleted during transfer fails the operation. Over-limit and interrupted copies remain retryable with a smaller scope.

Public share creation remains unchanged: 10,000 selected records and a 16 MiB immutable snapshot, note opt-in, revocation and idempotent import. Supporting larger published snapshots requires segmented durable storage and paginated recipient retrieval; it is not safe to lift those limits merely because copying can stream.

Tests cover more than 10,000 records, ID-only enumeration, bounded pulls, cross-batch citations, Unicode, cancellation, midstream failure, terminal validation, empty/over-limit selection, authentication and complete provenance. `verify:large-sharing` exercises the real client stream decoder, failed-copy retry and link management at three viewport widths.

## Refresh startup

The home page now has an explicit graph Suspense fallback within its authenticated shell. AI configuration and background source/job checks live in their own Suspense boundary: they no longer delay rendering already saved graph data, and a failed maintenance check cannot remove the graph. Graph record and edge reads remain necessary for the first graph.

The iframe host shows a branded status until first paint. A later latency pass makes navigation restoration non-blocking, including when the prior selection is an older record that needs reauthorization; the ready graph stays visible and user interaction cancels stale restoration. Navigation state and half/full detail behavior remain intact. The render watchdog now grants a fresh heartbeat window after the parent event loop stalls or the system clock moves backward; a slow parent timer cannot by itself trigger a frame restart during restoration. Cold frame initialization has a 15-second grace budget, extended to 35 seconds only for an acknowledged frame awaiting navigation/record restoration (whose API timeout is 30 seconds). Initialization therefore cannot enter repeated five-second frame replacement while a legitimate restore request is pending. After the bounded budget, or for an already applied view, a genuinely unresponsive child with normal parent ticks still triggers recovery. The fallback makes genuine loading visible; it does not fabricate an empty library or mark pending work as complete.

`graph-startup.test.ts` holds AI configuration indefinitely and verifies the graph resolves independently. `verify:library` delays restoration of an older record, checks the graph is already visible while the older record is held, then releases the request and verifies the same page/selection returns. Physical iPhone/network latency and production-scale index performance still require real-device/load measurement.

# Workspace startup latency

The production `pg_stat_statements` sample read on 2026-12-12 showed graph bookmark metadata averaging 4.79 ms (114 calls, maximum 319.18 ms) and edge reads averaging 0.41 ms (463 calls, maximum 5.35 ms). The database is in `us-east-1`, aligned with the current Vercel `iad1` deployment region; moving regions was not needed. These are database execution statistics, not end-to-end page timings; network, authentication, JavaScript and remote search latency are separate.

## Remove blocking restoration

The iframe is visible after its first theme/paint acknowledgement. Restoring a saved search, imported collection or older selected record no longer hides an otherwise usable graph. Search/import restoration keeps its existing compact status and retry controls in the host, with query and scope preserved if it completes normally.

Pointer, wheel and meaningful keyboard navigation establish current user intent. If navigation is still being restored, the host cancels a pending older-item fetch and abandons automatic search/import restoration through the existing generation fence. A late frame restore message also checks for prior interaction before changing camera or selection. This prevents a delayed response from pulling the user away from work they already started. Persisted data remains limited to account/tab-scoped navigation, with no source or note caches added.

A valid account-scoped saved navigation also skips the 1.18-second spatial entrance: returning users get nodes, labels and links immediately, while a first visit retains the existing entrance and reduced-motion behavior.

Performance marks expose `cheesecool:frame-ready`, `cheesecool:graph-first-visible` , `cheesecool:navigation-restored` and reason-tagged `cheesecool:frame-restart`. Slow server authentication and graph reads log only durations and graph counts (no account IDs, URLs, queries, source text or notes), allowing real production bottlenecks to be distinguished.

## Avoid redundant authentication round trips

The proxy refreshes/verifies sessions with `auth.getClaims()` according to Supabase's current Next.js guide. This project publishes ES256 signing keys, allowing cached JWKS verification. The home page and private APIs retain their existing fresh `getUser()` checks and RLS; no authorization decisions use user-editable metadata or unverified session cookies. Refresh updates both request and response cookies, with explicit private/no-store headers for refreshed responses (the installed SSR SDK exposes the one-argument cookie callback).

Known public static assets bypass the proxy entirely. Pages and `/api/` paths continue to match, including API paths that happen to resemble asset filenames. Public asset exclusions do not turn into blanket API exemptions.

## Verification and limits

`verify:workspace` holds the saved-search response indefinitely, verifies the graph becomes visible while recovery is still pending, then releases it and verifies reading/navigation restoration. It also repeats with real list interaction before release, proving the late result cannot replace the chosen item. At 320/390/1280 px, one concurrent-build fixture run observed roughly 1.27–1.36 seconds from reload to visible graph with the search held. These fixture times are not production or physical-device latency guarantees; the important assertion is that first visibility is independent of remote search completion.

Unit regressions cover verified-claims use, refreshed-cookie forwarding/private headers, asset/API matching, and late pointer/wheel/keyboard restoration guards. Existing import, share, copy and reading continuity checks remain authoritative. No schema change or historical data rewrite is required. Very large published snapshots and server-backed graph classification remain separate work.

References checked: https://supabase.com/changelog.md and https://supabase.com/docs/guides/auth/server-side/nextjs.md (2026-12-12).

# Codeforces API for Forces

Reviewed 2026-12-30 against [Introduction](https://codeforces.com/apiHelp), [Methods](https://codeforces.com/apiHelp/methods) and [Objects](https://codeforces.com/apiHelp/objects). See [observations](SOURCES.md) for the subset exercised. Usage recommendations are provisional.

## Transport and access

Use HTTPS GET at `https://codeforces.com/api/{methodName}` with encoded query parameters. Request plain JSON only. Check transport status, size, content type and body shape before parsing. A successful envelope has `status: "OK"` and method-specific `result`. A failure has `status: "FAILED"` and a diagnostic `comment` instead. HTTP success alone is insufficient. Escape and redact diagnostics. HTML, a challenge, malformed JSON or a missing result is never an empty history.

**At most one API request per two seconds.** Excess calls can yield FAILED with “Call limit exceeded”. No increased signed quota or guaranteed quota scope identified. Schedule all accounts through one queue with at least 2.2 seconds between starts, one in flight, one app instance per profile store. Other clients may share a budget. Prefer interactive verdict reads over background work. On throttling pause the whole queue. See [sync design](../../ARCHITECTURE.md).

Anonymous reads expose public data. Despite the introduction's broad language, individual method restrictions govern. Signing supplies the key owner's access, subject to resource permissions. No delegated login, website session, statement body or submission write method appears in the catalog. General localization uses optional `lang=en` or `ru`, **except when the method forbids extra parameters**.

For private data a user generates a key and secret at [API settings](https://codeforces.com/settings/api). In a future Rust-only signer, include apiKey and time (Unix seconds, reject drift beyond five minutes). Sort every pair except apiSig lexicographically by name then value. Join as name=value with ampersands. Choose a fresh random six-character prefix R. Compute the hex SHA-512 digest of `R/methodName?sortedPairs#secret` with an established library. Send apiSig equal to R followed by that digest. Never send the secret, persist the preimage or log URLs. Validate against the published example with dummy values and verify encoding of special characters before any private feature. No key needed for MVP.

## Method contracts

Required parameters are bold. All other listed parameters are optional. Lists below describe result, after removing the envelope. Store IDs as wide integers, seconds as UTC timestamps where absolute, and indices as strings. Unknown fields and enum additions must survive upgrades without changing known meanings.

|Method and purpose|Query|Result and constraints|Provisional use|
|---|---|---|---|
|user.info — resolve profiles|**handles** separated by semicolons, at most 10,000, checkHistoricHandles defaults true|User[] in requested order. Canonical handle, avatar URLs, rank, rating and maxima where present, activity and registration times. Unrated fields can be absent.|Resolve aliases before tracking. Chunk within URL limits. Keep only display fields. A match proves no ownership.|
|user.status — account history|**handle**, from (one-based), count, includeSources (own only)|Submission[] descending ID. No documented cursor or by-ID filter. Omit sources.|Start at 1, use small overlapping pages. Revisit pending IDs.|
|user.rating — rating history|**handle**|RatingChange[] without paging. Contest ID/name, handle, rank at update, update time, old/new ratings. Rank may diverge from later standings.|Sort by update time, reconcile all events. Empty does not mean rating zero.|
|problemset.problems — catalog|tags separated by semicolons, problemsetName for a custom set|Object containing problems[] and problemStatistics[]. No pagination. Problem has optional contestId and problemsetName, index, localized name, type PROGRAMMING or QUESTION, optional points and rating, tags. Statistics carry optional contestId, index, solvedCount.|Fetch infrequently. Join by scoped contestId and index within requested set, never assume parallel positions. Leave ambiguous statistics unknown. Filter locally.|
|contest.list — schedule and phases|gym boolean selects Gym, groupCode requires group read access|Contest[] without paging. ID, name, scoring type, phase, frozen, durationSeconds, optional startTimeSeconds and relativeTimeSeconds. Signed results can include accessible private gyms and mashups.|Use actual ID from data, never round number. Track phase for provisional results. Separate private cache if added.|
|contest.status — contest history|**contestId**, handle, from (one-based), count, asManager, includeSources|Submission[] descending ID. Manager mode requires manager rights and source inclusion requires that mode and permission.|Narrow reconciliation to a known contest and handle. No manager flags. Respect visibility.|
|contest.standings — ranklist|**contestId** only for ordinary regular public access. Other modes below.|Object with contest, problems[] and rows[]. Row has party, rank, points, penalty, hacks and problemResults[] aligned with problems. Results can be preliminary.|Defer. Large full responses and frozen rankings make this unsuitable for individual verdict polling.|
|contest.ratingChanges — round deltas|**contestId**|RatingChange[] after contest, no paging. No promise of publication time or changes for unrated rounds.|Optional analysis after publication. Unavailable data stays unknown.|

**Standings exception.** For an ordinary user of a regular contest, use only anonymous GET with exactly contestId. No lang, signature, paging or unofficial filters. Only public, visible, full official standings qualify. Gym and mashup standings require a signed request with view permission. Where allowed, from (one-based), count, handles (semicolon list up to 10,000), room, showUnofficial and participantTypes (comma list without spaces) filter rows. asManager is privileged. Do not generalize old examples across modes.

## Remaining catalog

|Methods|Scope and access|
|---|---|
|blogEntry.comments, blogEntry.view, user.blogEntries|Comments or full entry by blogEntryId, short entries by handle. Public when visible.|
|recentActions, problemset.recentStatus|Activity by maxCount up to 100, submissions by count up to 1,000 with optional problemsetName. Global samples cannot replace account history.|
|user.ratedList|Rated profiles filtered by activeOnly, includeRetired or contestId. Avoid bulk profile collection.|
|contest.hacks|By contestId, privileged asManager option. Own hacks during contest, wider details delayed. Exclude from Forces.|
|user.friends, group.isManager|Authorization required. Friend handles with optional onlyOnline, or groupCode and handles to boolean map.|
|system.status|Infrastructure health and five-minute throughput. No per-submission guarantee. Avoid routine probing.|

## Freshness and completeness

Submission contains id, optional contestId, creationTimeSeconds, relativeTimeSeconds, problem, author (party members, participant type and possible team), programmingLanguage and judging fields described in [verdict handling](SUBMISSION_WORKFLOW.md). No guaranteed read-after-write interval, retention horizon, stable snapshot across pages, push stream or exact judge transcript identified. Backfill visible history on demand until exhausted, record coverage and revisit for rejudges. Label progress “observed” until backfill completes. A frozen ranklist concerns standings and does not establish a universal rule for status responses. Unavailable, empty and stale are different states.

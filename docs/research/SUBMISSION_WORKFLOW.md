# From local source to an official verdict

**2026-12-30 decision — NO-GO for invisible submission.** No write method in the [official catalog](https://codeforces.com/apiHelp/methods). No verified permission or reliable session and receipt contract for a native replacement. A user-controlled official page inside Forces is a conditional experiment. No login, POST, solution upload or authenticated test was performed.

## Available paths

|Path|What the user does|Evidence and failure boundary|
|---|---|---|
|Browser handoff|Save a local file, open Codeforces, check identity and problem, choose language, upload or paste, submit once and note the ID.|MVP. Requires an external browser. Forces cannot observe the click or guarantee that the saved revision was sent.|
|Embedded official page|Same manual steps inside a visibly separate site window.|Possible without external launch if allowed and functional. No injected prefill, hidden clicks, intercepted credentials or automatic ID capture. Browser fallback on incompatibility.|
|Native send|Would require a sanctioned submission interface with documented access, encoding, identifiers, acceptance and duplicate behavior.|Unavailable on present evidence. Do not ship an experimental hidden POST path.|

Historical [cf-tool](EXISTING_CLIENTS.md) obtained a session and CSRF token, posted source text with contest ID, problem index and a numeric language selector, parsed a success message and watched recent submissions. This documents past coupling, not a current form contract. [oj removed its sender](https://github.com/online-judge-tools/api-client/issues/127). [Crawler directives](https://codeforces.com/robots.txt) restrict bots on login, contest, submission and status paths. No inference of automation permission from a functioning form. See [policy review](SECURITY.md).

Use the exact contest ID and string index, including suffixes, and distinguish problemset, Gym and group contexts. Show selected source revision, target and intended runtime before handoff. Save UTF-8 without silent transcoding, preserve whitespace, offer deliberate file selection and warn about clipboard managers if copying. The site's current language menu is authoritative. API programmingLanguage is a display string, not a stable form ID. Python versions and PyPy are distinct. Neither current numeric mappings nor accepted encoding, size caps or duplicate rejection semantics were verified. Let the official form validate them.

### Participation boundaries

- **Practice** on finished public contests is the only proposed initial mode. User checks that practice is actually selected.
- **Live** has registration, timing, party, possible pretests, freeze, system tests and round-specific rules. No automatic actions or time-critical reliability claims. Prefer the site throughout.
- **Virtual** has its own start and relative time. Never start, join or select a participation mode automatically. Do not infer practice from the original end date alone.
- **Gym, group and mashup** may require distinct access, team or manager rights. No automated handling, caching or inference from a public ID. A signed read is no authority to submit.

## Proposed state machine

1. **Draft → ready.** Local tests are optional. Persist a local attempt UUID, selected account, problem key, expected mode, language label, local revision fingerprint and UTC time. If available, capture the latest visible ID for this scope. No source body or cookies in the ledger.
2. **Ready → handed off.** Persist before opening the site. Debounce double clicks and show an existing unfinished attempt for the same revision and target. Handoff means the page was requested, not that Codeforces received anything. Never queue offline sends.
3. **Handed off → awaiting evidence / cancelled / explicitly rejected.** User reports the outcome. A login prompt, lost connection, ambiguous message, closed window, missing history or timeout after a possible send is **unknown**. Do not send again. Renew sessions only through user interaction. Even an apparent rejection warrants checking history if receipt is uncertain.
4. **Awaiting evidence → linked.** Prefer the ID the user reads from Codeforces. Verify it against user.status or contest.status and check party membership, contest, index and participant type. Otherwise show plausible new IDs using baseline, time with clock tolerance and language as hints. Ask for explicit selection even with one candidate. Two tabs, team activity or delayed indexing can race. A local fingerprint cannot identify remote code from public metadata. Never silently choose the latest. If nothing matches, keep unresolved and offer manual status review.
5. **Linked → judging → reported.** Upsert by official ID within origin and visibility scope. Keep time of observation, testset and raw verdict. An ID proves receipt, not acceptance. Reopen on changes. Preserve historical observations for rejudges. Recompute solved state if the last qualifying OK changes.
6. **Recovery.** Persist each transition transactionally. On restart resume reads for linked or user-confirmed pending attempts only. Show unresolved handoffs for review, never reopen a form automatically. A user may dismiss an unknown attempt without declaring failure. Require an explicit new user decision after reconciliation for another attempt. No automatic resend under any condition.

### Reading results

Use [Submission and Party](https://codeforces.com/apiHelp/objects). There is no documented by-ID lookup in the reviewed catalog. Read a small recent user page, narrowing by contest and handle where helpful, then page with overlap if the ID has moved. Batch all pending IDs per account. A suggested foreground cadence is 5, 10, 20 then 30 seconds between reads, subject to the [shared budget](CODEFORCES_API.md). After five minutes switch to manual or infrequent refresh with a visible last-check time. Pause offline or on access denial. Never poll HTML. No latency guarantee.

|Observed value|Display and interpretation|
|---|---|
|Absent verdict, SUBMITTED, TESTING|Pending or undisclosed. Show passed count if meaningful.|
|OK|Official success for the reported testset. Label SAMPLES or PRETESTS explicitly. Do not promise final acceptance during system testing.|
|PARTIAL|Show returned points and testset. Do not count as fully solved.|
|COMPILATION_ERROR, RUNTIME_ERROR, WRONG_ANSWER|Show the actual category. Ordinary submission metadata does not promise compiler output, failing input or checker logs.|
|TIME_LIMIT_EXCEEDED, MEMORY_LIMIT_EXCEEDED, IDLENESS_LIMIT_EXCEEDED|Show the relevant limit failure. No inference from local times.|
|FAILED, CRASHED, INPUT_PREPARATION_CRASHED, SECURITY_VIOLATED, CHALLENGED, SKIPPED, REJECTED|Retain the exact outcome, distinguish judge and other outcomes from a wrong answer. Never trigger a resend.|
|New value or invisible record|Show unknown or unavailable, preserve the last observation and offer site review.|

Display passedTestCount, testset, maximum single-test timeConsumedMillis and memoryConsumedBytes with units. Do not derive a failing test number by adding one. Treat pretests, challenge phases and nonfinal contests as provisional. Even a finished result can change. A freeze on standings is not proof of submission visibility. Never work around hidden results.

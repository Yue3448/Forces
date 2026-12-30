# Phase 1 integration evidence · 2026-12-30

**Production decision — blocked.** Public reads and local checks worked within the scopes below. Completing practice without manually opening Codeforces still depends on permitted statement access, authentication and submission with a trustworthy receipt. An external browser handoff alone cannot meet this requirement.

[Experiments](../../experiments/) ran on Arch Linux with Python 3.14.8, systemd 262 and bubblewrap 0.13.1. Verified means observed within the stated scope. Partially verified indicates a component or simulation passed with material gaps. Unverified means the target behavior was not demonstrated. Unsupported refers to the current documented interface.

## Results

|Capability|Classification|Evidence and limits|
|---|---|---|
|Anonymous profile|Verified|user.info returned one profile with a handle. No ownership inferred.|
|Problem catalog|Verified|problemset.problems with implementation tag returned 3,099 problems and 3,099 statistics. No positional join assumed.|
|Contest information|Verified|contest.list returned 2,186 records with ID, name and phase.|
|Submission history|Verified|user.status returned 20 visible rows including accepted and rejected results. No sources requested.|
|Rate limiting and errors|Verified|Concurrent synthetic reads through one client started 2.2 seconds apart on a fake clock. HTTP 429 with Retry-After paused all reads for 42 seconds and FAILED throttling for 30. HTML, API failure, malformed JSON and invalid rows stopped reads. No live throttling induced.|
|Visible ID synchronization|Verified|A repeat user.status read matched a prior ID with OK on TESTS. Both live probe runs returned the same aggregate counts.|
|Pending through final verdict|Partially verified|Synthetic delayed ID, missing verdict, TESTING, OK, rejudge to WRONG_ANSWER, PRETESTS, partial, future value and unavailability passed. No live transition timing. Polling scans only 20 rows with at most five reads and 5, 10, 20, 30 second delays.|
|Statement and submission via official API|Unsupported|No documented full statement or solution write method identified.|
|Title, full narrative, I/O, samples, limits, formulas, images and notes|Partially verified|Offline synthetic XHTML import preserved ordered multilingual paragraphs, TeX text, raw limits, I/O, a table, note and local figure reference with alt text. A second layout separated interactive transcripts. No image bytes or math rendering tested.|
|Live statement retrieval and completeness|Unverified|Only a validated official problem link and offline stream import. No real page fetched by the prototype. The fixture subset uses XML parsing and explicit sections. Real HTML5 layouts remain untested.|
|Browser session, expiry and logout|Partially verified|Disposable incognito Chromium and loopback HTTP fixture observed absence, presence, deletion, renewal and expiry of an HttpOnly cookie. Local expiry, switch and disconnect invalidated handoff contexts.|
|Credential protection|Partially verified|Secret Service session collection stored, read and deleted a random canary. No password collection or disk fallback. Persistent encryption, locked provider behavior and revocation remain unverified.|
|Codeforces login, renewal and server logout|Unverified|No real identity used. No WebKitGTK runtime found on this host. Chromium does not establish WebKit isolation or site compatibility.|
|Submission preparation and reconciliation|Partially verified|Local user confirmation bound a context to a practice attempt with UTF-8 digest, language, contest ID and exact index. SQLite restart preserved uncertainty and blocked duplicate preparation. Team member matching and explicit ID choice distinguished concurrent rows.|
|Authenticated submission and receipt|Unverified|No send transport, form interaction or authenticated request. A local context is a user assertion. Public metadata cannot prove which source revision reached the judge.|
|Local Python execution|Verified|Synthetic stdin echoed correctly, stderr stayed separate, output stopped at 65,536 bytes, and a one-second timeout stopped a sleeping parent and child. No matching transient cgroup remained after stop.|
|Production isolation|Partially verified|Private network showed only loopback, connect was denied, home and user runtime paths were absent, D-Bus environment was absent and no-new-privileges and seccomp were active. No hostile-code assurance.|
|Complete desktop workflow|Unverified|No production application, signed reads, editor packaging or integrated live workflow tested.|

## Failures and security limits

- The workspace sandbox initially blocked DNS, the user bus and loopback binding. The dedicated probes ran with reviewed host access. The runner always invoked systemd and bubblewrap. There is no direct host interpreter fallback.
- The initial broad network syscall filter terminated startup. Returning EPERM exposed a failed NETLINK_ROUTE bind during bubblewrap loopback setup. The tested filter denies connect, listen, accept and accept4 alongside network namespace isolation. It is a limited denylist. The read-only /usr/lib mount is broad. The supervisor requests 128 MiB memory, no swap, 12 tasks, one CPU quota, an 8 MiB tmpfs and six-second service lifetime. Actual controller enforcement under load, cancellation, supervisor loss, minimal mounts and Ubuntu compatibility need separate checks. Use only reviewed synthetic cases.
- An early timeout assertion expected a nonzero launcher code. Explicit systemd stop returned zero. The test now checks the supervisor reason, observed process startup and cgroup disappearance. Local results never count as official verdicts.
- Import rejects challenges, unrecognized sections, malformed markup, scripts, remote figure URLs and unpaired examples. Samples normalize CRLF/CR to LF, convert br to LF and terminate each line wrapper once. Unsupported structures require the official view. No statements or assets copied from Codeforces.
- The session probe uses a fake origin and generated marker. Only the fixture server checks cookie presence. No website cookies enter the client. The five-minute local confirmation limit is experimental. The ledger conservatively blocks identical revisions even after linking. It has no automatic resend or restart action.

## Policy and remaining validation

Rechecked the [API introduction](https://codeforces.com/apiHelp), [methods](https://codeforces.com/apiHelp/methods), [objects](https://codeforces.com/apiHelp/objects), [terms](https://codeforces.com/terms) and [crawler directives](https://codeforces.com/robots.txt). The documented budget is one request per two seconds. Curl is restricted to /api/. The [general contest rules](https://codeforces.com/blog/entry/4088) and [AI rules](https://codeforces.com/blog/entry/133941) were inaccessible in the research reader. No live round targeted. Recheck individual rules before any participation. No challenges bypassed or external inquiries sent.

1. Establish permission for on-demand statement transformation, assets, attribution, retention, embedded login and user-operated submission separately. For native sending require a sanctioned write and receipt contract. Compare authorized batch, interactive, formula-heavy and illustrated problems section by section, including sample bytes and corrections.
2. Validate isolated WebKit storage, redirect restrictions, native command denial and crash cleanup on synthetic origins. If permitted, let the user sign in directly on the visible official origin, verify the displayed handle, exercise expiry and logout, then verify private access ends. Stop on challenges. Never copy session data.
3. **Separate explicit authorization required before any real submission.** Agree on one finished public practice problem, account, exact source revision and current language. Confirm practice mode and user approval for that single attempt. The user operates the official form once. Record the displayed ID, verify party, mode, contest, index and language via public history, and follow that ID through judging. Check the official result against the local observation. If visibility or receipt is uncertain, leave unresolved and never retry automatically. User authorization alone cannot establish platform permission for automation.

## Recommended architecture and reproduction

Keep the [provisional architecture](../../ARCHITECTURE.md) with one native read scheduler, scoped cache, durable attempt ledger, isolated browser identity and a separate fail-closed runner. Preserve raw verdicts and last observations across missing pages. Require an authorized reader and submission mechanism before promising the primary workflow. Avoid coupling application availability to a website session.

Run from the repository root. The first command runs 11 offline tests and skips four host cases. The second ran **15 tests successfully** on this Arch host. The last three probes are separate opt-in checks. They require curl with header write-out support, Chromium and PyGObject with libsecret and an available session collection respectively. Use one public probe at a time with the shared API budget free.

```sh
python3 -B -m unittest discover -s experiments -v
FORCES_TEST_RUNNER=1 python3 -B -m unittest discover -s experiments -v
python3 -B experiments/public.py "$PUBLIC_HANDLE"
python3 -B experiments/browser.py
timeout 10 python3 experiments/vault.py --test-session-collection
```

# Forces · Phase 0 feasibility decision

**2026-12-30 · NO-GO for the complete invisible workflow. CONDITIONAL GO for a practice companion.** Codeforces publishes enough data for a useful desktop catalog and official verdict history. It does not document full statement retrieval or submission in the [API catalog](https://codeforces.com/apiHelp/methods). A working website form would still leave access permission, session reliability and duplicate handling unresolved.

The decisive compromise is visible to users. For now they must read the official page and submit there in a browser. An approved embedded window could remove the external launch, but users would still see and operate Codeforces. No production implementation or authenticated testing occurred.

## Capability matrix

GO indicates sufficient evidence for the stated scope. CONDITIONAL GO requires the named checks. NO-GO excludes a release promise on current evidence. Reliability and risk are qualitative estimates. Links lead to evidence and limitations.

|Feature|Integration mechanism|Official support|Technical feasibility|Reliability|Security risk|Policy considerations|Recommended implementation|Supporting sources|
|---|---|---|---|---|---|---|---|---|
|Problem browsing|problemset.problems|Supported|GO|High with cache|Low|Request budget|Local search, rating and tag filters|[API](CODEFORCES_API.md)|
|Profile and progress|user.info, rating, status|Supported reads, derived progress|GO for visible history|High with coverage markers|Low to medium|Minimize retained data|Track handle without login|[Methods](https://codeforces.com/apiHelp/methods)|
|Contest discovery and standings|contest.list, standings, ratingChanges|Partial|GO for public list, conditional for standings|Medium|Low|Visibility and query restrictions|Show schedule, defer ranklists|[API](CODEFORCES_API.md)|
|Problem statement retrieval|Official page or authorized transform|Website only|CONDITIONAL GO for viewing, NO-GO for guaranteed native coverage|Variable|High for HTML|Rights, challenges, crawler rules|Official link now, permission before embedding or parsing|[Reader](PROBLEM_RETRIEVAL.md)|
|Authentication|Signed API reads or interactive site|Partial, separate identities|CONDITIONAL GO for private reads or isolated web login|Medium to unknown|High|No delegated session contract found|Avoid credentials in MVP|[Session study](AUTHENTICATION.md)|
|Solution submission|Website form|No documented API write|NO-GO for invisible send|Low for automation|High|Permission unresolved, restricted paths|Manual official form only|[Workflow](SUBMISSION_WORKFLOW.md)|
|Embedded submission|User-operated remote window|Requires investigation|CONDITIONAL GO for a permission-gated trial|Unknown|High|Confirm embedding and login allowed|Isolate and test before release|[Auth](AUTHENTICATION.md)|
|Verdict synchronization|user.status or contest.status|Supported visible reads|GO for known visible IDs|High eventually, timing unknown|Low|Honor hidden results|Poll with backoff and revisit rejudges|[Observations](SOURCES.md)|
|Live, virtual and restricted Gym participation|Site and role-specific access|Partial reads only|NO-GO for integrated participation|Unknown|High|Round rules and access rights|Defer|[Policy](SECURITY.md)|
|Local code execution|Python supervisor|Local only|CONDITIONAL GO|Depends on containment|High|User-controlled code only|Disable until isolation passes|[Runner](SECURITY.md)|
|Linux distribution and editor|Tauri 2, WebKitGTK, Monaco|Framework support|CONDITIONAL GO|Depends on distro|Medium|Dependency and license review|Native packages and offline launch tests|[Linux](LINUX_COMPATIBILITY.md)|
|WakaTime|Optional CLI|Independent service|Requires investigation|Unknown|Medium|Explicit consent and metadata review|Defer|[Security](SECURITY.md)|

## Smallest useful release

Start with public finished-round practice, cached metadata, profile and submission history, a local editor, manual cases, file export, official browser links and explicit ID matching. Add local Python only after containment passes. Clearly distinguish local checks, handoff, receipt and official verdict. Never present this scope as browser-free.

**Decision trigger.** If external browsing is unacceptable, pause the integrated product until Codeforces clarifies permitted interaction and an isolated window passes compatibility tests. If an invisible interface is mandatory, require a sanctioned content and submission path, including authoritative receipts. Historical clients are insufficient evidence. See [next experiments](../../ROADMAP.md), [provisional architecture](../../ARCHITECTURE.md) and [evidence register](SOURCES.md).

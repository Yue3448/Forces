# Evidence register

Reviewed **2026-12-30**. Documentation is a point-in-time contract, direct reads are observations from one environment, and repository inspection describes specific revisions. Recommendations and proposed timeouts are engineering judgments. No SLA, legal permission or runtime compatibility inferred from a successful read.

## Codeforces primary material

- [Introduction](https://codeforces.com/apiHelp) — response envelope, two-second rate limit, localization, signing and clock tolerance. [Methods](https://codeforces.com/apiHelp/methods) — read catalog, permissions, source flags and special standings restrictions. [Objects](https://codeforces.com/apiHelp/objects) — metadata boundaries, judging fields and optional values. No documented statement, submit, login exchange or by-ID verdict method found.
- [Terms](https://codeforces.com/terms) — restrictions, author grant, contest-specific rules and revisions. [Privacy](https://codeforces.com/privacy) — cookies and personal data. [Crawler directives](https://codeforces.com/robots.txt) — agent-specific and general exclusions. No specific permission for Forces obtained.
- [Contest rules](https://codeforces.com/blog/entry/4088) and [AI rule](https://codeforces.com/blog/entry/133941) — direct article opens were unavailable through the research reader. Indexed excerpts including [Codeforces archive](https://codeforces.com/page/34?locale=en) indicated contest-specific variations and AI restrictions. Full latest wording and individual round rules need renewed review. [Login](https://codeforces.com/enter) unavailable in reader. No protected form inspected.

## Anonymous read observations

Direct API GETs spaced more than two seconds apart, without login, cookies supplied by the user or a key. Only aggregate observations retained here. Counts can change.

|Request|Observed response|What it supports|
|---|---|---|
|[contest.list](https://codeforces.com/api/contest.list)|HTTP 200, OK, 2,186 entries|Accessible regular contest list. Web reader also returned JSON.|
|[contest.status for 566](https://codeforces.com/api/contest.status?contestId=566&from=1&count=1)|HTTP 200, OK. First submission carried ID, author, problem, language, verdict OK, testset, passed count, time and memory.|One visible historical result. No measurement of live latency.|
|[Filtered problemset](https://codeforces.com/api/problemset.problems?tags=implementation)|HTTP 200, OK, 3,099 items in each of problems and problemStatistics. First problem had identity, name, type, rating and tags.|Metadata and statistics shape. Neither universal completeness nor positional alignment proven.|

**Access limitations.** Before checking robots.txt, direct curl reads outside /api/ included the three API help pages and [problem 1A](https://codeforces.com/problemset/problem/1/A) (HTTP 403 challenge pages) and terms (HTTP 200). The crawler file reviewed afterward limits curl to /api/. Do not repeat those website probes. No challenge was solved. Public web reader snapshots showed the documentation and problem structure. Snapshot availability differs from direct access. Do not treat either result as an availability guarantee.

No rate stress, real credentials, authenticated calls, solution sends, external permission requests, desktop builds, packaging, sandbox trials or installed-client tests. Other methods were assessed from documentation. The attempted [WebKitGTK ephemeral manager reference](https://webkitgtk.org/reference/webkit2gtk/stable/ctor.WebsiteDataManager.new_ephemeral.html) was inaccessible. Linux isolation is unverified.

## Repository evidence

[Source inspection notes](EXISTING_CLIENTS.md) contain pinned file links, dates and license observations for [cf-tool](https://github.com/xalanq/cf-tool), [oj](https://github.com/online-judge-tools/oj), [api-client](https://github.com/online-judge-tools/api-client), [CP Editor](https://github.com/cpeditor/cpeditor) and [Competitive Companion](https://github.com/jmerle/competitive-companion). [Removal discussion](https://github.com/online-judge-tools/api-client/issues/127) is independent maintainer testimony only.

## Platform and security references

- [Tauri build prerequisites by distribution](https://v2.tauri.app/start/prerequisites/)
- [Debian launcher, libraries and baseline](https://v2.tauri.app/distribute/debian/)
- [AppImage portability limits](https://v2.tauri.app/distribute/appimage/)
- [Remote access and application command defaults](https://v2.tauri.app/security/capabilities/)
- [Window builder, navigation and incognito options](https://docs.rs/tauri/latest/tauri/webview/struct.WebviewWindowBuilder.html)
- [Native window cookie methods](https://docs.rs/tauri/latest/tauri/webview/struct.WebviewWindow.html)
- [HTTP client cookies and redirects](https://docs.rs/reqwest/latest/reqwest/struct.ClientBuilder.html)
- [SQLite support and migrations](https://v2.tauri.app/plugin/sql/)
- [Production frontend distribution](https://v2.tauri.app/start/frontend/vite/)
- [Monaco worker requirements](https://github.com/microsoft/monaco-editor)
- [Desktop secret service protocol](https://specifications.freedesktop.org/secret-service/latest/)
- [Namespace sandbox and caller policy responsibilities](https://github.com/containers/bubblewrap)
- [Job accounting and resource controllers](https://docs.kernel.org/admin-guide/cgroup-v2.html)
- [Arch WebKitGTK package](https://archlinux.org/packages/extra/x86_64/webkit2gtk-4.1/)
- [GTK display backend selection](https://docs.gtk.org/gtk3/running.html)
- [WakaTime configuration and logs](https://github.com/wakatime/wakatime-cli)
- [Contextual escaping and sanitization](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html)
- [Math renderer trust and limits](https://katex.org/docs/security.html)
- [Interpreter isolation flags](https://docs.python.org/3/using/cmdline.html)
- [SQLite integrity checks and schema metadata](https://sqlite.org/pragma.html)
- [Ubuntu 24.04 release notes](https://documentation.ubuntu.com/release-notes/24.04/) and [namespace policy background](https://ubuntu.com/blog/ubuntu-23-10-restricted-unprivileged-user-namespaces) — sandbox compatibility requires testing.

Recheck moving documentation and version-specific Rust APIs against locked releases before implementation. Verify access rules before any future request. Record material changes in [progress](../../PROGRESS.md).

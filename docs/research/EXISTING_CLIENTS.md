# Implementation evidence

Inspected 2026-12-30 using shallow default-branch checkouts outside the project. Dates are tip commit dates, a maintenance signal only. Licenses checked in root LICENSE files. No third-party program was run or copied into Forces. Source links pin the inspected revisions.

## [Codeforces Tool](https://github.com/xalanq/cf-tool) · Go CLI · MIT

Tip 2020-03-01, 4aff868. Long gap, high compatibility risk. [Login](https://github.com/xalanq/cf-tool/blob/4aff8682ad0d1e14155c9744a3f27780576bb11e/client/login.go) uses a cookie jar and recoverable password. [Parser](https://github.com/xalanq/cf-tool/blob/4aff8682ad0d1e14155c9744a3f27780576bb11e/client/parse.go) relies on regular expressions over input/output HTML and literal file labels. [Submit](https://github.com/xalanq/cf-tool/blob/4aff8682ad0d1e14155c9744a3f27780576bb11e/client/submit.go) reads CSRF, sends a website form, checks an English confirmation and takes the first watched result as ID. Offers sample download, submission and watching. Separate those operations, but reject password retention, brittle text matching and latest-ID correlation. README coverage is not current operational proof.

## [Online Judge Tools](https://github.com/online-judge-tools/oj) and [api-client](https://github.com/online-judge-tools/api-client) · Python CLI/library · MIT

CLI tip d90b0a2 on 2024-05-03, adapter 615c345 on 2024-02-18. Older snapshots. The [Codeforces service](https://github.com/online-judge-tools/api-client/blob/615c345f169e2603e0b907287559a4535fc3c6f9/onlinejudge/service/codeforces.py) uses a requests session, credential callback and login form, combines contest API data with HTML sample parsing and language-option discovery, and recognizes several URL families. Its submit_code explicitly reports removal. [Issue 127](https://github.com/online-judge-tools/api-client/issues/127) cites broken behavior, maintenance and ethical concerns. This is the maintainer's assessment, not an official ban. Adopt capability-specific availability so a broken sender cannot disable reads.

## [CP Editor](https://github.com/cpeditor/cpeditor) · C++/Qt desktop · GPL v3

Tip 8d4542b on 2026-12-25, recent activity. Inspected extension headers allow v3 or later. [CompanionServer](https://github.com/cpeditor/cpeditor/blob/8d4542b8b6c9fb1125a8828afe42512e62e16c55/src/Extensions/CompanionServer.cpp) receives HTTP JSON tasks for editor testing. [CFTool](https://github.com/cpeditor/cpeditor/blob/8d4542b8b6c9fb1125a8828afe42512e62e16c55/src/Extensions/CFTool.cpp) launches an external submit command with file and target via QProcess. Authentication and actual submission depend on the configured helper. A current editor does not validate its helper. Separate editor and integration failures. Prefer explicit file import to an inbound HTTP listener. Do not transplant GPL code without licensing review.

## [Competitive Companion](https://github.com/jmerle/competitive-companion) · TypeScript browser extension · MIT

Tip df90fab on 2026-06-29, activity within the year. [Codeforces parser](https://github.com/jmerle/competitive-companion/blob/df90fabb52e8f566ea3382405e22d246af5d6a69/src/parsers/problem/CodeforcesProblemParser.ts) operates on browser DOM, reads limits, localized file labels, sample pre blocks and alternative layouts. [Contest parser](https://github.com/jmerle/competitive-companion/blob/df90fabb52e8f566ea3382405e22d246af5d6a69/src/parsers/contest/CodeforcesContestParser.ts) is separate. Access follows the browser context. No independent sign-in or solution sender in the problem parser. Useful precedent for typed sample import, not a complete native reader. Browser dependency, variant drift and pairing only up to the shorter list demand explicit completeness checks.

**Conclusion.** The two apparent submission routes above share a dependency pattern. They are not independent demonstrations of supported submission. MIT or GPL rights in client code do not license Codeforces materials or confer platform access. Reimplement ideas independently, review notices before any reuse.

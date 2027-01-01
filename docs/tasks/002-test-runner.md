# 002 · Local test runner

**Implemented in 0.2.2 · Handoff by Codex · 2027-01-01**

## Goal and current behavior

Run reviewed personal Python or Kotlin drafts only on explicit request. Each stage requires a systemd user unit, enforced cgroup limits and bubblewrap. Missing protection stops execution. Kotlin compilation and execution use separate sandboxes. Keep local results separate from Codeforces verdicts.

## Files and decisions

- [Runner](../../src-tauri/runner.py) and [helper tests](../../src-tauri/test_helpers.py)
- [Limits and runtime requirements](../PHASE5.md#local-execution-and-language-mapping) and [D003](../DECISIONS.md#d003--require-isolation-for-local-tests)

## Checks and next step

From `src-tauri/`, `env -u FORCES_TEST_RUNNER python3 -B -m unittest -v test_helpers` passed four helper tests on 2027-01-01. Four host sandbox tests were skipped. This run did not verify host isolation.

Next check on supported Linux hosts with the required isolation facilities. Run `FORCES_TEST_RUNNER=1 python3 -B -m unittest -v test_helpers.Sandbox` from the same directory with synthetic fixtures. Record the distribution, runtime versions, skips and cleanup results. Keep execution disabled wherever isolation fails.

## Research handoff · Codex · 2027-01-01

[Findings and proposed checks](../research/EDITOR_AND_TESTS.md). On Arch, seven helper and host tests passed. Kotlin was skipped because discovery found only Python. Confirmed a final newline mismatch with a synthetic sample. Next proposed check is a shared comparator fixture matrix. Ubuntu and Kotlin remain open. Documentation only.

## Implementation handoff · Codex · 2027-01-01

Implemented [D005](../DECISIONS.md#d005--one-isolated-test-suite-per-explicit-run). [Workspace panel](../../src/test-panel.tsx), [comparison](../../src/local-tests.ts), [job lifecycle](../../src/use-suite.ts), [Rust bridge](../../src-tauri/src/suite.rs) and [supervisor](../../src-tauri/runner.py) support Run selected, Run all, Stop and Retry failed. Shortcuts default to Alt+R and Alt+Shift+R. Preserved Antigravity's target-only restrictions, named personal cases, sample copies and manual comparison. Only Python 3, PyPy 3 and Kotlin JVM profiles can request execution.

**Checks on Arch.** 91 Vitest tests, ESLint, TypeScript, Vite, rustfmt, Clippy, 25 offline Rust tests, one additional opt-in Rust host cancellation and restart test and 13 Python helper and host tests passed. Release Tauri build with --no-bundle used extracted work/sys libraries. Xvfb with synthetic guest data in English and Russian confirmed keyboard launch, two matched cases, a mismatch at the final LF and per-case timings. Three Python supervisor echo suites with one input took 82, 113 and 111 ms. Ten inputs took 1,318, 1,301 and 1,207 ms. These measurements exclude the renderer and IPC.

**Limits and next check.** The Kotlin host test was skipped because Java and kotlinc are absent. One-build reuse, warnings and compile failure were checked with synthetic stages. PyPy was tested with mocked discovery. Verify installed Kotlin and PyPy, Ubuntu and native Wayland. No live Codeforces checks or official submissions.

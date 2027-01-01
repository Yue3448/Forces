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

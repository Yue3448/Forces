# Editing and local tests in Forces 0.2.2

2027-01-01 · Codex · Research at `45d0a58`. Proposals only. See [editor](../tasks/001-editor.md), [runner](../tasks/002-test-runner.md) and [existing isolation limits](../PHASE5.md#local-execution-and-language-mapping).

Start with the feedback loop from a failing example back to the draft. Keep CodeMirror 6, the current identifier-only completion rules and explicit local execution. The first release can improve comparison, search and error navigation without introducing a persistent language server.

## Evidence from the current build sources

|Observation|Consequence|
|---|---|
|[samplePairs](../../src/statement-conversion.ts) parsed fenced input and output containing one line each as `"12"`. In the real Python sandbox, `print(input())` on that input returned `"12\n"` with exit 0.|[Workspace](../../src/workspace.tsx) compares decoded strings with strict equality. The only difference can be invisible. Pasted output also uses a separate truthiness check that skips empty strings.|
|The result snapshot stores language, draft and input. Expected output comes from the current selection. The UI shows one result and stores one personal input per [journal entry](../../src/practice.ts).|Editing the expected answer or switching between cases with identical input can relabel a previous result. A new run replaces its predecessor.|
|[findMatches](../../src/editor-search.ts) returned 2,000 ranges for 2,001 occurrences of x. The Replace all handler uses that bounded list.|A bulk edit can leave matches behind without warning. The limit on highlights also limits edits.|
|[Template management](../../src/editor-snippets.tsx) exists. [Language extensions](../../src/editor-extensions.ts) intentionally omit automatic template expansion.|Reuse saved templates through an explicit command. Preserve the existing typing behavior.|
|[Rust](../../src-tauri/src/main.rs) serializes execution with a try-lock, caps request JSON at 512 KiB and waits for helper completion. [Python](../../src-tauri/runner.py) compiles Kotlin on every request.|Parallel calls can return busy. A loop of single calls would recompile Kotlin for every example. Live progress and cancellation require a different job lifecycle.|

## First changes and acceptance tests

1. **Explain mismatches.** Share one comparator between pasted and executed output. Keep exact decoded text as the default. Show expected and actual side by side, highlight the first difference with line and column, label end of file and allow visible spaces, tabs and line breaks. Offer an explicit line mode that converts CRLF to LF and removes at most one final LF per side. An optional token mode compares sequences of whitespace-separated strings. Always show the selected mode. Preserve the original text. Avoid global trim, numeric guessing and any claim of an official verdict.
   - Test `12` vs `12\n`, CRLF, two final newlines, trailing spaces, blank lines, Unicode and `01` vs `1`. Distinguish no expected value from an intentionally empty answer. Skip comparison on process failure. Flag invalid UTF-8 before replacement decoding can produce an apparent match.
2. **Keep results attached to their case.** Snapshot the problem and profile scope, stable case ID, draft revision, language, runtime options, input, expected value and comparison mode. Store one immutable result per case in memory. Mark changed results stale. Offer explicit re-comparison of saved stdout when only the expectation or mode changed. Never reuse results across profiles.
   - Change the draft mid-run, switch to another problem and try two cases sharing stdin with different expectations. A late response must never replace a newer result.
3. **Jump from an error to code.** Real sandbox probes for a syntax error and division by zero both named `/tmp/main.py` and line 1 in stderr. Make recognized lines clickable and navigate within the matching editor revision. Treat stderr as untrusted text, accept only bounded line numbers in the virtual draft, and keep the original message. Ignore arbitrary paths and terminal escapes. Validate Kotlin output separately before supporting it.
   - Test forged filenames, invalid line numbers, stale runs and Unicode. Use line-level navigation until column units are verified. Preserve cursor history, draft and undo. Add a direct Go to line command using the same navigation logic.
4. **Fix Replace all.** Keep a bounded highlight list. Detect overflow by checking for one additional match. Initially block partial replacement with an explicit message, then support complete bounded edits in one undo transaction. Test 1,999, 2,000 and 2,001 matches, invalid regex and Undo.

## Next milestone · Run selected, run all and retry failures

Show a compact case list below the editor. Each row has a name, origin, state and elapsed wall time. Selecting a row opens input, expected, actual and stderr. Keep imported cases read-only and allow copying a case to a named personal list. Migrate the existing personal fields once, preserving pasted output, empty values and old journal data if saving fails. Never run on import, edit or startup.

Example of the proposed panel with synthetic results:

```text
Run selected    Run all    Stop    Retry failed        Exact
Local tests     1 matched · 1 mismatch · 1 unchecked
  Sample 1      Matched          108 ms
> Sample 2      Mismatch         112 ms     Line 1, column 3
  Empty input   No expectation    97 ms
Expected        12<EOF>
Actual          12<LF><EOF>
```

- **One bounded job.** Hold the runner slot across a sequential suite. Give it a native job ID and tie events to that ID and immutable draft. Compile Kotlin once per suite and reuse its in-memory JAR only within that job. Start a fresh sandbox per case for both languages. A compile failure ends the suite with one diagnostic. Keep compiler warnings separate from program stderr. Report build time separately from each sandbox stage.
- **Budgets.** Preserve 64 KiB source plus input per case, 64 KiB per displayed stream, 16 MiB JAR, existing time and cgroup limits. Validate total encoded request size and cap case count, cumulative output and total elapsed time. Start experiments with 20 cases, 1 MiB aggregate output and 60 seconds total including compilation. These are proposed limits. Explain any excess before execution where possible. Never truncate a suite silently.
- **Stop safely.** Replace the final-only helper response with bounded progress messages and a native cancellation path independent of the run lock. Stop scheduling, stop the active service and confirm cgroup cleanup before reporting cancellation. If cleanup is uncertain, block further launches pending verification. Keep completed results and label pending cases skipped. Distinguish missing runtime, busy, isolation unavailable, compile error, timeout, output limit and program exit. Never infer memory exhaustion from an exit code alone.
- **Verify.** Use synthetic fixtures for one build and N isolated executions, cross-case file isolation, cancellation during compile and run, window close, late events, cleanup failure, output flood and retry of failed cases only. Compare one and ten cases on Arch and Ubuntu. Record median and slowest of repeated runs, including startup overhead. Timing is local wall time, unsuitable for predicting judge limits.

## Editor follow-up

- Add a searchable Insert template command with preview, language filter, current indentation and one-step undo. Test that Tab, Enter and Space keep their existing behavior outside the picker. Add configurable Run selected and Run all shortcuts with conflict detection, including Russian layouts. Suppress them while a modal or input method composition is active.
- For navigation, evaluate [CodeMirror search commands](https://github.com/codemirror/search/blob/main/CHANGELOG.md) for Go to line and highlighting matching words. Avoid binding a second search panel over the existing Ctrl+F and Ctrl+H.
- For Python, trial explicit Check and Format with preview. [Ruff CLI](https://docs.astral.sh/ruff/configuration/) supports stdin and isolated configuration. Use a fixed executable in a bounded sandbox with no project configuration, network or cache writes. Configuration isolation alone provides no process containment. Feed diagnostics to [CodeMirror setDiagnostics](https://github.com/codemirror/lint/blob/main/src/lint.ts) only for the current revision. Preserve a usable editor when Ruff is missing. Defer continuous analysis and LSP until startup, memory and process cleanup are measured.
- For Kotlin, validate compiler diagnostics and the [compile and run JAR workflow](https://kotlinlang.org/docs/command-line.html) on an installed toolchain before adding a language server. Avoid persistent build caches until there is evidence that suite-local reuse is insufficient.

## Checks and limitations

On Arch Linux, `npm test` passed 67 tests. In `src-tauri`, `FORCES_TEST_RUNNER=1 python3 -B -m unittest -v test_helpers` passed four helper tests and three host tests covering I/O and boundaries, output limits and descendant timeout. Kotlin was skipped because discovery found only Python. Three separate Python echo stages took 76, 125 and 115 ms measured with a monotonic timer around stage(), excluding the UI and Rust IPC. These are exploratory observations. No Kotlin speedup was measured.

The parser and search probes used the repository functions bundled in memory with esbuild. The result comparison and replacement paths were traced in source. No native UI interaction, Ubuntu, Ruff, live Codeforces access or new feature implementation was tested. External references above were consulted on 2027-01-01.

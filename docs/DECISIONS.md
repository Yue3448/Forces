# Forces · Decision log

Dates refer to the decision or the date its existing behavior was confirmed in the repository. See [progress](../PROGRESS.md) for the chronological record and the [roadmap](ROADMAP.md) for open work.

## D001 · Keep official judging on Codeforces

**2026-12-30 · Accepted.** Public reads support practice and visible history. The [feasibility review](research/FEASIBILITY.md) found no documented API for sending solutions. A history row cannot identify a local draft. Keep submission manual and ambiguous attempts unresolved. Revisit only when the [Phase 3 conditions](ROADMAP.md#phase-3--core-competitive-programming-workflow) are met.

## D002 · Bundle CodeMirror 6

**2027-01-01 · Implemented.** The [editor](tasks/001-editor.md) uses CodeMirror compartments to apply settings without replacing the view or losing undo history. This supersedes the Monaco proposal in the original experiments. Keep automatic suggestions local and accept them explicitly.

## D003 · Require isolation for local tests

**2027-01-01 · Implemented.** Drafts execute code on the user's machine. The [test runner](tasks/002-test-runner.md) must refuse to run if [containment checks](PHASE5.md#local-execution-and-language-mapping) fail. A local comparison has no official verdict status.

## D004 · Share repository context between agents

**2027-01-01 · Accepted.** Chat history may be unavailable to the next agent. [AGENTS.md](../AGENTS.md) holds the shared rules. [GEMINI.md](../GEMINI.md) directs Antigravity to them. Keep one task record per topic and use this log for decisions that affect later work.

## D005 · One isolated test suite per explicit run

**2027-01-01 · Implemented.** [The workflow review](research/EDITOR_AND_TESTS.md) identified repeated Kotlin compilation and ambiguous comparisons. Keep a single native slot for the full suite, reuse the JAR in memory within that suite and isolate each input independently. Preserve strict comparison by default. Label optional comparison modes and stale results explicitly. See [limits and stop behavior](PHASE5.md#local-test-suites--2027-01-01).

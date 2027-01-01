# 001 · Workspace editor

**Implemented in 0.2.2 · Handoff by Codex · 2027-01-01**

## Goal and current behavior

Keep Python and Kotlin drafts editable offline. Changing settings preserves the cursor, undo history and draft. Suggestions appear after two characters or on Ctrl+Space. Tab accepts an active suggestion and otherwise indents. Enter inserts a newline. Snippet expansion is disabled. Undo and redo support Latin and Cyrillic layouts.

## Files and decisions

- [Editor view and keymaps](../../src/editor.tsx), [preferences](../../src/editor-config.ts) and [extensions](../../src/editor-extensions.ts)
- [Editor tests](../../src/editor.test.tsx) and [D002](../DECISIONS.md#d002--bundle-codemirror-6)

## Checks and next step

`npm test -- src/editor.test.tsx` passed all 24 tests on 2027-01-01. These run in jsdom. Native WebKitGTK behavior remains unverified for the latest changes.

Next check in a desktop build with a synthetic draft. Select a completion with the mouse, switch keyboard layouts, collapse the sidebar and verify that undo restores the previous text. Ruff and language servers remain deferred.

## Research handoff · Codex · 2027-01-01

[Findings and proposed checks](../research/EDITOR_AND_TESTS.md). Verified the 2,000-match search limit and traced partial replacement. All 67 frontend tests passed. Next proposed check is a mounted Replace all regression with 2,001 matches. Native UI checks remain open. Documentation only.

## Implementation handoff · Codex · 2027-01-01

[Editor tools](../../src/editor-tools.tsx) add Ctrl+G, line and column, selected word highlighting, advisory Python syntax diagnostics and a searchable template picker. Python and Kotlin templates insert only on request. The [workspace](../../src/workspace.tsx) links recognized Python traceback frames to the matching draft. [Search](../../src/editor-search.ts) now separates the decoration limit from bounded bulk replacement. See [architecture](../ARCHITECTURE.md) for limits.

Passed 82 frontend tests, including 32 editor tests, ESLint, Prettier, TypeScript, Vite and Tauri release build with --no-bundle using work/sys. A standalone synthetic editor harness in Chromium and WebKitGTK on Xvfb showed a Python syntax warning, opened the picker, inserted the integer input template and opened Go to line. Full desktop interaction and Wayland remain unchecked. Next verify actual keyboard and mouse behavior in the packaged app. Ruff, Kotlin diagnostics and language servers remain deferred.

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

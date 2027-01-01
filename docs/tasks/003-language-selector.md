# 003 · Language icons and compiler/interpreter picker

**Implemented · Handoff by Antigravity · 2027-01-01**

## Goal and current behavior

Replaced the Workspace draft language native `<select>` with a custom accessible picker (`CodeLanguagePicker`) displaying bundled SVG logos for 17 Codeforces programming languages: Python, C++, C, Kotlin, Java, C#, Rust, Go, JavaScript, Ruby, PHP, Haskell, OCaml, Pascal, Scala, D and Perl. Icons appear **only on programming languages** (never on compiler/interpreter rows or triggers). `Settings → Languages` reuses `CodeLanguagePicker` with `localCodeLanguages` (`Python`, `Kotlin`) without wrapping the listbox in a `<label>`.

Added an adjacent Codeforces-style compiler/interpreter dropdown (`RuntimePicker`) filtered by the selected language, with **no logo icons** inside the runtime popup or trigger:
- Python: `Python 3` (local runnable), `PyPy 3` (local runnable when `pypy3` is installed), `Python 2.7` (legacy target), `PyPy 2.7` (legacy target).
- C++: `GNU G++23`, `GNU G++20`, `GNU G++17`, `GNU G++14`, `Clang++20`, `MS C++ 2017` (Codeforces targets).
- C: `GNU GCC C11`, `GNU GCC C17`, `Clang C`.
- Kotlin: `Kotlin · JVM 21`, `Kotlin · JVM 17`, `Kotlin · JVM 1.8` (local runnable with `-jvm-target`).
- Java: `Java 21`, `Java 17`, `Java 11`, `Java 8`.
- C#: `.NET SDK 9 (C# 13)`, `.NET SDK 6 (C# 10)`, `Mono C#`.
- Rust: `Rust 2024`, `Rust 2021`, `Rust 2018`.
- Go: `Go`. JavaScript: `Node.js`, `JavaScript V8`. Ruby: `Ruby 3`. PHP: `PHP 8`. Haskell: `Haskell GHC`. OCaml: `OCaml`. Pascal: `Free Pascal`, `PascalABC.NET`, `Delphi`. Scala: `Scala 3`, `Scala 2.13`. D: `DMD`. Perl: `Perl 5`.

Each draft persists `targetLanguage` and `runtime` in `Entry` (`src/practice.ts`), keeping `Entry.language` strictly `"Python" | "Kotlin"` for compatibility with the bundled editor, runner and WakaTime. `RuntimePicker` shows local availability dots for locally runnable profiles and a distinct target-only dot/note for Codeforces-only options.

No hardcoded Codeforces `programTypeId` form IDs, automatic submissions, website scraping, or sandbox weakening.

## Affected files

- `src/assets/languages/*.svg` (17 language logos; removed unused `pypy.svg`)
- [code-language.ts](../../src/code-language.ts), [code-language-picker.tsx](../../src/code-language-picker.tsx), [code-language-picker.test.tsx](../../src/code-language-picker.test.tsx)
- [workspace.tsx](../../src/workspace.tsx), [settings.tsx](../../src/settings.tsx), [main.tsx](../../src/main.tsx), [practice.ts](../../src/practice.ts), [integrations.ts](../../src/integrations.ts), [russian.ts](../../src/russian.ts), [style.css](../../src/style.css)
- [runner.py](../../src-tauri/runner.py), [test_helpers.py](../../src-tauri/test_helpers.py)
- [ROADMAP.md](../ROADMAP.md), [DESIGN.md](../../DESIGN.md), [PROGRESS.md](../../PROGRESS.md)

## Checks and results

- `npx prettier --check` on touched files (`code-language.ts`, `code-language-picker.tsx`, `code-language-picker.test.tsx`, `workspace.tsx`, `settings.tsx`, `practice.ts`, `russian.ts`, `style.css`): passed.
- `npx eslint` on touched TS/TSX files: passed (0 errors, 0 warnings).
- `npm test -- src/code-language-picker.test.tsx`: 9/9 passed (verifies unique IDs, all 17 languages have icons, `localCodeLanguages` is Python/Kotlin only, `RuntimePicker` renders zero `<img>` icons across Python, C++ and Kotlin, keyboard navigation, Escape/outside click dismissal, local availability vs target-only status).
- Rendered all 17 SVGs into a contact sheet (`rsvg-convert` + `montage`) and visually verified them; adjusted `cpp.svg` so the second `+` sits cleanly inside the hexagon and re-rendered `cpp-fixed.png`.
- `npx tsc --noEmit`: 0 errors in our picker/registry/settings/practice files; 2 external errors in `src/workspace.tsx` pointing to `./test-panel` from concurrent work by Codex (left untouched).

## Skipped checks and limits

- Because the checkout has concurrent in-progress `./test-panel` work from Codex, a full `vite build`, Tauri rebuild and local binary install were NOT rerun for the expanded 17-language update. Once that work finishes, rebuild and verify `TestPanel` handles `runtime.localRunnable` (blocking local runs for `python2`, `pypy2` and non-Python/Kotlin targets) and recheck the live window.
- `runner.py` still runs only `python3`, `pypy3` (when installed under existing `ROOTS`) and Kotlin JVM `1.8`/`17`/`21`.
- Syntax highlighting and WakaTime still cover only Python and Kotlin (`Entry.language`).
- Did not touch any concurrent Codex files or processes.

## Next concrete step

After the concurrent `./test-panel` refactor completes, run full `npm run build`, `npm test`, `npm run lint`, and rebuild/install the local Tauri binary. Also guard `TestPanel` against `!runtime.localRunnable` so target-only profiles (`python2`, `pypy2`, C++, Rust, etc.) cannot trigger `runner.py`.

## Runner integration · Codex · 2027-01-01

[Task 002](002-test-runner.md) now checks localRunnable and language consistency in the panel and before invoking a suite. The native supervisor rejects unsupported languages and runtime selections. The combined frontend, Tauri build and guest smoke checks passed. No installation was performed.

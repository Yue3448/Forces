# Forces desktop design

The persistent rail holds destinations and preferences. The header pairs the current location with explicit refresh actions. The status bar shows the local identity, cache state and command shortcut. The reading surface scrolls independently. Focus Mode keeps the draft and problem controls visible.

## Tokens

Use semantic custom properties from src/style.css. The initial dark palette draws on Rosé Pine. Theme choice persists locally.

|Purpose|Token|Dark|Light|
|---|---|---|---|
|Workspace|--base|#141318|#f7f6fa|
|Navigation|--rail|#19181e|#eeedf4|
|Surface|--panel|#1e1c24|#ffffff|
|Raised fields and headers|--raised|#252130|#f4f1fa|
|Hover|--hover|#332b40|#e9e4f3|
|Dividers|--line|#302d38|#d6d1de|
|Primary text|--text|#e0def4|#282435|
|Metadata|--muted|#a6a1bc|#615c70|
|Actions and problem IDs|--accent|#c4a7e7|#76449f|
|On accent|--ink|#221633|#ffffff|
|Acceptance|--green|#9ccfd8|#126c61|
|Pending or provisional|--gold|#f6c177|#865200|
|Errors and negative verdicts|--red|#fa8ca7|#982342|
|Focus ring|--blue|#9ccfe4|#236785|

Selection mixes 14% of the current accent into the rail. Use a stronger secondary text color and lighter dark-theme errors than the initial brief for legibility on tinted surfaces. Pair color with text for all verdicts.

## Identity and layout

- Pair the 3-bar Rosé Pine mark in [forces.svg](src-tauri/icons/forces.svg) with the lowercase **forces.** wordmark. Use the same asset in the rail, guest welcome and About. Run `sh packaging/linux/icons.sh` with librsvg to render each desktop PNG directly from the SVG. The 512px Tauri asset is icon.png. Keep transparent corners at every size. Keep credits in About and README.
- Use the Linux system sans at 14px/1.5 with tabular digits, 22px page titles, 16px section headings, 13px tables and 12px metadata. The welcome headline uses 28px. Use monospace for IDs, local test data and configurable 10–32px drafts.
- Space actions by 8px, stacks and split panels by 16px, and laptop page edges by 24–28px. On wider displays use 32–48px insets and cap reading pages at 1440px. At 960px or less collapse the rail and stack the Home and Analytics columns.
- Center one onboarding form for new guests. Retain guest practice tools when a catalog or unfinished work exists. For tracked profiles, keep activity and recent history together beside unfinished work, recommendations and difficulty counts.

## Component geometry

|CSS token|Radius|Use|
|---|---|---|
|--xs|6px|Key hints, summaries, active code lines|
|--sm|8px|Compact actions, ratings, verdicts and list items|
|--md|12px|Fields, navigation, buttons, nested tables and editor wells|
|--lg|16px|Groups, standalone tables and avatar|
|--xl|20px|Profile and split panels|
|--floating|24px|Onboarding, command palette and confirmation dialog|
|--pill|999px|Switches, scroll thumbs and progress tracks|

Clip tables and editor contents at their boundaries. Round small activity cells at half the smallest token. Keep the 16–18px Lucide icons thin. Use native fields, checkboxes styled as switches, and modal dialogs with a safe initial action. Keep the 2px focus ring, daily count disclosure, textual verdicts and Tab exit from CodeMirror. Native popup menus and tooltips can follow the system theme.

Use 150ms color and switch transitions, 120ms focus color transitions and a 140ms entrance for dialogs and panels. Enable motion only with no reduced-motion preference. Keep cursor movement, resizing and navigation immediate.

Show loading, empty and cache failure states explicitly. Preserve test set, observation time and official status in detailed history. Keep local checks and annotations separate. Statement uses a rounded read-only panel with a local version selector, import preview, scrollable content, copyable sample blocks and a secondary official link. Retry appears only on desktop communication failure. Personal text belongs in Notes. Submission remains manual.

## Clipboard statement workflow

The empty Statement panel leads with a rounded clipboard icon, a brief instruction, the primary paste action and its shortcut. **Open in Codeforces** launches the system browser. The selectable official URL and file and Companion controls remain accessible below. In text fields and CodeMirror, keyboard paste goes to the focused editor.

The preview shows the selected language and offers Markdown editing alongside Save and Cancel. A replacement names the affected action explicitly. A saved version has a reading column with section headings, local math, horizontally scrollable code and copyable sample blocks. Preview Markdown, Edit Markdown and Original import share one local draft. The original is read-only. The source view has a collapsible guide with copyable formulas. Reprocess original generates a preview from saved text or sanitized HTML. Cancel leaves saved edits intact. Reprocessing and re-importing over an existing language require confirmation before replacement. Long formulas scroll within the reading column and inherit the theme and statement scale. Deletion opens a modal for the selected language with Cancel focused. Reviewing examples opens editable input and output fields. Applying them opens Local test with a separate selection for personal data. All controls follow the current English or Russian interface while statement content keeps its original language.

## Interface language

Settings → General presents English and Русский in a native radio group. Each option has a 30px flag on the left, its native name and a radio indicator on the right. A 12px radius and a light wash of Iris mark the selected row in either theme. The focus ring surrounds the whole option. Tab enters or leaves the group, arrow keys select a language and Space selects the focused option.

The [language registry](src/languages.ts) supplies each locale identifier, native name, display name, flag and message catalog. Bundle flags with the desktop frontend. Preserve the Union Jack’s 2:1 proportions and offset diagonals. The Forces Russian flag uses three equal horizontal stripes in a 3:2 frame with softly rounded corners. Forces intentionally uses azure `#42AAFF` between white `#FFFFFF` and red `#D52B1E`.

The interface preference applies immediately and persists across launches. Existing installations start in English. Workspace keeps each imported statement’s language and the draft’s programming language as separate choices.

## Scaling and readability

Settings → Appearance provides three sliders with step buttons. Interface scale runs from 75% to 175% and statement scale from 75% to 200%, both in five-point steps starting at 100%. Editor size runs from 10px to 32px in single pixels and retains the 15px default. The Editor category shares the same size setting. Click a value to reset just that setting. Reset to defaults in this section restores all three, leaving the theme, panel width and other preferences intact.

The shell applies [Tauri webview zoom](https://v2.tauri.app/reference/javascript/api/namespacewebview/#setzoom) to the bundled main window. WebKit reflows the whole document, including dialogs and the workspace. Native GTK popups and title tooltips can follow desktop scaling. The other two values are relative to that page zoom and persist independently in the existing shared editor preferences. Statement text, headings, math, samples and Markdown source scale inside the reader. CodeMirror uses a theme with relative line spacing and requests fresh measurements without recreating the document. At narrow panel widths, labeled icons replace toolbar text and the reader scrolls under its controls.

## Keyboard

|Keys|Action|
|---|---|
|Ctrl K, arrows, Enter, Escape|Find, choose or dismiss a command|
|Alt 1–7|Home, Problemset, Workspace, Submissions, Analytics, Notebook, Settings|
|/ then Down|Search in Problemset or Notebook and focus the first match|
|Up, Down, Enter on problem titles|Move between rows and open a problem|
|Left, Right on the separator|Resize the statement in two percentage point steps|
|Ctrl Plus, Minus, 0|Increase, decrease or reset interface scale|
|Ctrl Alt Plus, Minus, 0 in Workspace|Increase, decrease or reset editor size|
|Ctrl wheel over Statement or source|Adjust only the hovered panel|
|Ctrl S|Explicitly save the draft|
|Ctrl Shift F, Escape|Toggle or leave Focus Mode|

Plus accepts Shift where needed and the unshifted equals key. Keypad add, subtract and zero also work. The scaling shortcuts take priority over existing custom reset-key assignments. Reassign conflicting actions in Keybindings.

## Data and interpretation

Home and Analytics use all cached Codeforces observations for the active handle across all modes. The coverage line shows the submission count, distinct solves and time of the last complete public scan. Legacy caches prompt for a refresh. The Home preview shows five rows. Submissions pages through the complete list in groups of 50. Only the heatmap and rolling trends use fixed time windows. A blank activity cell means no observed submission. It cannot establish inactivity. The streak counts consecutive local calendar days with an observation through today. Weeks are rolling seven-day windows. Solves count distinct problems with OK on TESTS, assigned to the earliest observed acceptance. Acceptance counts all such attempts divided by TESTS attempts with a verdict other than TESTING or SKIPPED. An empty denominator displays a dash. Topics count one attempt under each available tag.

Practice picks take the first four catalog matches within the inclusive rating range and optional topic, excluding observed attempts, marked solves and drafts. Older solves may reappear. Continue working includes observed attempts and drafts without an observed or marked solve. Personal marks never change official metrics.

## Phase 5 preferences

Settings uses wrapping category buttons and compact rows with labels, hints and native controls. The defaults above remain available. Ocean and Mint reuse the blue and green tokens for accents. Compact mode reduces padding. The editor can follow the shell, use either palette independently or suppress highlighting. The optional minimap summarizes line widths and supports pointer jumps. The footer opens Integrations and shows WakaTime status separately from public sync. About identifies the project and contributors alongside local diagnostics. Local test results stay in the workspace with separate standard output and diagnostics.

## Editor experience

Settings → Editor is grouped into Appearance, Editing, Intelligence and Language tools with a scoped Restore defaults action. Nested brackets use a restrained five-color Rosé Pine palette (Gold `#F6C177`, Iris `#C4A7E7`, Foam `#9CCFD8`, Rose `#EBBCBA`, Pine `#31748F` in dark mode with higher-contrast equivalents in light mode) and subtle wavy underlines for unmatched brackets. Matching bracket highlights, indentation guides (with an accent active guide), fold gutters, completion popups, snippet placeholders and the search/replace panel all follow the active theme and independent editor font scale with rounded corners and soft borders.

Tab exits CodeMirror when no completion popup is open and no snippet field is active. `Ctrl+F` opens Find, `Ctrl+H` opens Replace, `Ctrl+Space` triggers completion, `Ctrl+]`/`Ctrl+[` indents or outdents, `Ctrl+/` toggles line comments, `Alt+↑/↓` moves lines, `Ctrl+Shift+D` duplicates lines and `Ctrl+Alt+↑/↓` adds cursors. Pressing `Escape` dismisses open completion popups or the search panel before leaving Focus Mode.

The Workspace language toolbar pairs a custom scrollable listbox displaying bundled SVG logos for 17 Codeforces programming languages with an adjacent Codeforces-style compiler/interpreter listbox containing no logo icons (icons appear on programming languages only). Both support `ArrowUp`/`ArrowDown`/`Home`/`End`/`Enter`/`Space`/`Escape`/`Tab`, active-option scrolling and outside-click dismissal, use semantic dark/light tokens, respect `prefers-reduced-motion`, and keep Focus Mode open when dismissed with `Escape`. Runtime options show local discovery status (`--green` dot when found, hollow `--muted` ring when missing, `--gold` while checking) for runnable Python/Kotlin profiles and a muted `--accent` dot for Codeforces-target-only options without claiming equivalence to Codeforces versions.

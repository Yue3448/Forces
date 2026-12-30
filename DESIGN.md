# Forces desktop design

The persistent rail holds destinations and preferences. The header pairs the current location with explicit refresh actions. The status bar shows the local identity, cache state and command shortcut. The reading surface scrolls independently. Focus Mode keeps the draft and problem controls visible.

## Tokens

Use semantic custom properties from src/style.css. The initial dark palette draws on Rosé Pine. Theme choice persists locally.

|Purpose|Token|Dark|Light|
|---|---|---|---|
|Workspace|--base|#171620|#f7f6fa|
|Navigation|--rail|#1c1b27|#eeedf4|
|Surface|--panel|#201f2d|#ffffff|
|Hover and selection|--hover|#302e43|#e9e4f3|
|Dividers|--line|#39374a|#d6d1de|
|Primary text|--text|#efedf8|#282435|
|Metadata|--muted|#b3afc7|#615c70|
|Actions and problem IDs|--accent|#c6a5ef|#76449f|
|On accent|--ink|#221633|#ffffff|
|Acceptance|--green|#8adbc9|#126c61|
|Pending or provisional|--gold|#f3c58f|#865200|
|Errors and negative verdicts|--red|#ff9daf|#ad304d|
|Focus ring|--blue|#9ccfe4|#236785|

## Components

- Use the Linux system font at 14px with 1.5 line height and tabular digits. Use 20px page titles, 16px section headings, 13px tables and 12px metadata. Problem IDs and drafts use monospace by default. Draft size ranges from 12 to 24px with optional wrapping.
- Keep related actions 8px apart. Separate sections by 16px and use 24–28px page insets at laptop width. Use one-pixel borders, 6px control corners and 9px section corners. At 960px or less collapse the rail and stack charts.
- Use Lucide line icons at 16px alongside labels. The angular F is original. Keep one primary action per task. Use accent on selected navigation and pressed controls, a tinted background on hover and reduced opacity for disabled actions. No animated transitions or automatic scrolling of content.
- Expose explicit loading status, actionable empty states and fixed error messages. Preserve cached content on network errors. Keep test set, observation time and official status visible in detailed history. Display local annotations separately.
- Use native buttons, select controls, modal dialog, summaries and text fields. Maintain a visible 2px focus ring and target at least 4.5:1 for normal text. Provide text for verdicts, numeric chart labels and a daily count disclosure beside the heatmap. Keep Tab available for leaving the editor.

## Keyboard

|Keys|Action|
|---|---|
|Ctrl K, arrows, Enter, Escape|Find, choose or dismiss a command|
|Alt 1–7|Home, Problemset, Workspace, Submissions, Analytics, Notebook, Settings|
|/ then Down|Search in Problemset or Notebook and focus the first match|
|Up, Down, Enter on problem titles|Move between rows and open a problem|
|Left, Right on the separator|Resize the statement in two percentage point steps|
|Ctrl S|Explicitly save the draft|
|Ctrl Shift F, Escape|Toggle or leave Focus Mode|

## Data and interpretation

Home and Analytics use all cached Codeforces observations for the active handle across all modes. The coverage line shows the submission count, distinct solves and time of the last complete public scan. Legacy caches prompt for a refresh. The Home preview shows five rows. Submissions pages through the complete list in groups of 50. Only the heatmap and rolling trends use fixed time windows. A blank activity cell means no observed submission. It cannot establish inactivity. The streak counts consecutive local calendar days with an observation through today. Weeks are rolling seven-day windows. Solves count distinct problems with OK on TESTS, assigned to the earliest observed acceptance. Acceptance counts all such attempts divided by TESTS attempts with a verdict other than TESTING or SKIPPED. An empty denominator displays a dash. Topics count one attempt under each available tag.

Practice picks take the first four catalog matches within the inclusive rating range and optional topic, excluding observed attempts, marked solves and drafts. Older solves may reappear. Continue working includes observed attempts and drafts without an observed or marked solve. Personal marks never change official metrics.


## Phase 5 preferences

Settings uses wrapping category buttons and compact rows with labels, hints and native controls. The defaults above remain available. Ocean and Mint reuse the blue and green tokens for accents. Compact mode reduces padding. The editor can follow the shell, use either palette independently or suppress highlighting. The optional minimap summarizes line widths and supports pointer jumps. The footer opens Integrations and shows WakaTime status separately from public sync. About identifies the project and contributors alongside local diagnostics. Local test results stay in the workspace with separate standard output and diagnostics.

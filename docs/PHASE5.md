# Settings, editor and integrations

Reviewed 2026-12-30. These features are local to the Linux desktop. Public Codeforces synchronization still uses the three existing reads and shared scheduler. No new access to official pages or accounts.

## Event contract

Use the typed singleton in [integrations.ts](../src/integrations.ts) for bundled modules. Inject a fresh `eventBus()` and fake clock for tests. A subscription returns a cleanup function. Delivery is synchronous, in registration order, without replay or persistence. Payloads are flat, frozen copies. Handlers should return immediately, handle their own asynchronous errors and unsubscribe on teardown. A synchronous exception in one observer leaves the rest running. No dynamic loading of external plugins or privileged webviews.

```ts
const unsubscribe = events.on("tested", ({ language, status }) => {
  updateLocalResult(language, status)
})
// On teardown
unsubscribe()
```

|Name|Producer and payload|
|---|---|
|opened|An editor buffer mounted. File events carry a pseudonymous draft ID and Python or Kotlin.|
|activity|Selection or caret movement in the focused editor.|
|modified|An editor document transaction changed text. No content is attached.|
|saved|The journal write succeeded. The explicit flag distinguishes Save from autosave.|
|problem|Workspace opened for a local problem key. This key can include a title and stays internal.|
|tested|Local run returned a status, including compile errors, timeouts and output limits.|
|submission|Reserved file event for a future authorized initiation. No producer today. Copying a draft or seeing a history row does not establish a send.|
|verdict|Manual account sync observed a new or changed verdict or test set relative to the displayed snapshot. Includes official ID, language label, test set and verdict. No draft association or guarantee of finality.|

## WakaTime

Followed the [official plugin guide](https://wakatime.com/help/creating-plugin) and inspected the [CLI](https://github.com/wakatime/wakatime-cli) and [v2.28.5 release](https://github.com/wakatime/wakatime-cli/releases/tag/v2.28.5). Verified options with the checksum-checked Linux amd64 executable. Discovery checks the private installation, WAKATIME_HOME, ~/.wakatime, ~/.local/bin and absolute PATH entries for wakatime-cli or Linux platform names. Use a trusted recent installation supporting --sync-ai-disabled. Older versions can reject options. The optional installer downloads only the named archive, checks the pinned SHA-256 from release metadata and atomically installs one executable in ~/.local/share/app.forces.desktop/activity. No automatic updates. Updating the pin requires another review.

Opt-in subscribes only to modifications, focused selection changes and explicit saves. Opening the application, restoring a buffer, autosaving, testing and viewing history generate no heartbeats. One monotonic gate per active subscription permits a changed file or language immediately and ordinary same-file events every 120 seconds. Explicit saves use --write with one-second suppression of overlapping events. Restarting or replacing the subscription resets the gate. The CLI handles batching, exclusions, retries and offline storage. CLI OK indicates process success only. Turning tracking off removes listeners. In-flight work may finish and an existing queue may be flushed by a later invocation, including by another editor using shared configuration.

The native adapter uses an empty .py or .kt marker for each virtual source file. The stable hash derives from the local scope and problem key and is pseudonymous, not anonymous. No draft, statement, console text or key travels in CLI arguments. The CLI receives a language, a fallback project, editor identifier and file path with --hide-project-folder. Timing, machine and CLI metadata may also be sent. File contents, dependency detection and line counts cannot describe the real draft. AI transcript synchronization is explicitly disabled. CLI stdout and stderr are discarded with log redirection. The dashboard button delegates one fixed HTTPS URL to xdg-open.

Shared mode trusts the user's CLI configuration, including its endpoint, credentials, proxy, privacy settings and offline policy. Forces never parses or edits that configuration. Private mode uses a masked Zenity prompt, secret-tool over [Secret Service](https://specifications.freedesktop.org/secret-service/latest/) and a transient anonymous file descriptor for --config. A separate CLI home isolates its queue and uses the default service. Missing dependencies or a locked keyring can prevent operation. Removing a key does not revoke it or erase queued metadata. Clear private queued activity before switching accounts if necessary. With Forces closed, the private activity directory can be removed to discard its CLI installation, markers and private queue. This leaves shared CLI state and Secret Service untouched.

## Local execution and language mapping

[runner.py](../src-tauri/runner.py) and [waka.py](../src-tauri/waka.py) are embedded in Rust and launched with isolated system Python. The main window receives narrowly routed helper operations. No shell command strings or user-selected host scripts. Runtime discovery uses /usr/bin defaults and absolute system paths. The actual [systemd user service](https://www.freedesktop.org/software/systemd/man/latest/systemd-run.html) checks root-owned read-only mount sources and parent permissions, cgroup v2 memory, swap, task and CPU ceilings and the subtree kill interface before starting [bubblewrap](https://github.com/containers/bubblewrap). Failure stops execution. An installation found in Settings may still fail these checks.

Each stage uses a fresh PID, network, IPC and mount environment, dropped capabilities, no new privileges, a restricted system call set, private proc and devices, a cleared environment, read-only runtime mounts and a 64 MiB writable tmpfs. Input travels in a sealed anonymous file. A supervisor drains stdout and stderr concurrently, stops the unit on overflow or timeout and checks for a leftover cgroup. RuntimeMaxSec backs up the wall timer after supervisor loss. One stage has 1 GiB memory, no swap, 64 tasks and one CPU of throughput. Source plus input is limited to 64 KiB. Each displayed stream is limited to 64 KiB. The build artifact cap is 16 MiB. No persistent executable cache. The broad /usr/lib mount, limited syscall filtering and shared kernel remain reasons to run only your own reviewed code. No interactive checker or remote judging.

- Python 3 or explicitly selected PyPy 3 runs main.py in isolated mode without site initialization or bytecode writes. Standard library only.
- Kotlin uses the selected kotlinc installation to locate compiler libraries, including the Arch /usr/share/kotlin layout. Java launches K2JVMCompiler with Main.kt, a JVM target and optional warning switch. A separate sandbox runs the [self-contained runtime JAR](https://kotlinlang.org/docs/command-line.html) with java -jar. Use a compatible compiler and Java pair. Arbitrary command templates, compiler plugins and build scripts are excluded.
- [Codeforces Submission](https://codeforces.com/apiHelp/objects) exposes programmingLanguage display strings. Recognized Python 3 and Kotlin families show .py and .kt in history. PyPy remains separate. Workspace shows the family to check in the official menu. Local versions can differ. No fixed form IDs, form interaction or inferred draft linkage.

### Local test suites · 2027-01-01

[The native slot](../src-tauri/src/suite.rs) accepts one suite at a time from the main window. The embedded supervisor reads one JSON line, then watches its stdin for EOF during each stage and between cases. A job-specific stop request closes that pipe. Parent exit also closes it. A stage only reports cancellation after the service has stopped and cleanup has been checked. An abnormal supervisor exit, missing final record or uncertain cleanup blocks further jobs in that process. Check leftover units before restarting. No unsandboxed fallback.

A suite accepts 1–20 cases and up to 512 KiB of serialized request data. Each input plus the source must fit 64 KiB of UTF-8. A 60-second suite deadline includes compilation and sandbox startup. Cleanup may take longer. The aggregate output budget is 1 MiB across displayed streams, including compiler diagnostics. The Kotlin JAR is built once, kept only in the supervisor and passed to a new sandbox for each input. A failed build skips execution. Invalid UTF-8 on stdout cannot produce a match.

[Frontend results](../src/use-suite.ts) are scoped to a mounted problem and profile. Each records the draft, execution options, input, expectation and comparison mode. The event channel provides progress and the final reply recovers any late results. The tested event carries status only alongside file identity. Durations measure elapsed wall time including startup and cleanup. The draft journal stores names, inputs, optional expectations and pasted text. Execution results stay in memory.

## Language servers considered separately

The [Pyright language server entry point](https://github.com/microsoft/pyright/blob/main/packages/pyright/langserver.index.js) would introduce a separate service runtime. The [JetBrains Kotlin LSP](https://github.com/Kotlin/kotlin-lsp) has its own distribution, project model and licensing considerations. Both require a document URI and version model, bounded process lifecycle, isolated filesystem access and safe handling of server requests. Current virtual drafts have no project tree. No language server was launched or shipped. [CodeMirror](https://codemirror.net/) provides local editing with Python parsing and Kotlin stream highlighting only.

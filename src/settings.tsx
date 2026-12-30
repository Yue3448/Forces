import { Brand } from "./brand";
import { useEffect, useState, type ReactNode } from "react";
import {
  BadgeInfo,
  ExternalLink,
  Keyboard,
  Palette,
  Plug,
  SlidersHorizontal,
  SquareTerminal,
  TextCursorInput,
} from "lucide-react";
import {
  bindings,
  chord,
  conflict as usedBy,
  helper,
  waka,
  type Change,
  type Preferences,
} from "./integrations";
const sections = {
  General: SlidersHorizontal,
  Appearance: Palette,
  Editor: TextCursorInput,
  Languages: SquareTerminal,
  Integrations: Plug,
  Keybindings: Keyboard,
  About: BadgeInfo,
};
type Section = keyof typeof sections;
export function Settings({
  prefs: p,
  set,
  theme,
  switchTheme,
  account,
  changeHandle,
  total,
  clear,
  status,
  diagnostics,
  syncAll,
  initial,
}: {
  prefs: Preferences;
  set: Change;
  theme: string;
  switchTheme: () => void;
  account?: string;
  changeHandle: () => void;
  total: number;
  clear: () => void;
  status: string;
  diagnostics: string;
  syncAll?: () => void;
  initial: Section;
}) {
  const [section, show] = useState<Section>(initial);
  const [found, report] = useState<Record<string, string>>({});
  const [note, say] = useState("");
  const [cli, detect] = useState("");
  const [waiting, wait] = useState(false);
  const [conflict, warn] = useState("");
  const { python, compiler, java } = p;
  useEffect(() => {
    let live = true;
    const timer = setTimeout(
      () =>
        helper<Record<string, string>>("runner", {
          action: "discover",
          python,
          compiler,
          java,
        })
          .then((v) => {
            if (live) report(v);
          })
          .catch(() => {
            if (live) report({});
          }),
      250,
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [python, compiler, java]);
  useEffect(() => {
    waka("discover")
      .then(detect)
      .catch(() => detect("Helper unavailable"));
  }, []);
  async function action(name: string) {
    wait(true);
    say("");
    try {
      const result = await waka(name);
      say(result);
      if (result === "Key saved") set({ vault: true });
      if (result === "Installed" || name === "discover")
        detect(name === "discover" ? result : "CLI found");
    } catch {
      say("Action failed. Check dependencies and connectivity.");
    } finally {
      wait(false);
    }
  }
  function row(label: string, control: ReactNode, hint?: string) {
    return (
      <label className="setting" key={label}>
        <span>
          {label}
          {hint && <small>{hint}</small>}
        </span>
        {control}
      </label>
    );
  }
  function pick(
    label: string,
    key: keyof Preferences,
    choices: (string | number)[],
    hint?: string,
  ) {
    return row(
      label,
      <select
        value={String(p[key])}
        onChange={(e) =>
          set({
            [key]:
              typeof p[key] === "number" ? +e.target.value : e.target.value,
          })
        }
      >
        {choices.map((c) => (
          <option key={c}>{c}</option>
        ))}
      </select>,
      hint,
    );
  }
  function toggle(label: string, key: keyof Preferences, hint?: string) {
    return row(
      label,
      <input
        type="checkbox"
        checked={!!p[key]}
        onChange={(e) => set({ [key]: e.target.checked })}
      />,
      hint,
    );
  }
  function path(label: string, key: "python" | "compiler" | "java") {
    return row(
      label,
      <input
        placeholder="Auto"
        value={p[key]}
        onChange={(e) => set({ [key]: e.target.value })}
      />,
      found[key] ?? "Unavailable",
    );
  }
  return (
    <div className="preferences">
      <div className="row tabs">
        {(Object.keys(sections) as Section[]).map((name) => {
          const Icon = sections[name];
          return (
            <button
              key={name}
              aria-pressed={section === name}
              onClick={() => show(name)}
            >
              <Icon />
              {name}
            </button>
          );
        })}
      </div>
      <section>
        <h2>{section}</h2>
        {section === "General" && (
          <>
            {pick("Open on startup", "start", [
              "Home",
              "Problemset",
              "Workspace",
              "Submissions",
              "Analytics",
              "Notebook",
            ])}
            {toggle(
              "Sync submissions on startup",
              "syncOnStart",
              "Check recent public submissions for the active handle. Refresh account checks the full history.",
            )}
            {toggle(
              "Download missing catalog",
              "catalog",
              "After manual account sync only.",
            )}
            {row(
              "Problem catalog",
              <button disabled={!total} onClick={clear}>
                Clear catalog
              </button>,
              total.toLocaleString() +
                " cached problems · Keeps history and drafts",
            )}
          </>
        )}
        {section === "Appearance" && (
          <>
            {row(
              "Theme",
              <select value={theme} onChange={switchTheme}>
                <option value="dark">Dark</option>
                <option value="light">Light</option>
              </select>,
            )}
            {pick("Accent", "accent", ["Iris", "Ocean", "Mint"])}
            {pick("Interface font", "ui", [
              "system-ui",
              "sans-serif",
              "serif",
              "monospace",
            ])}
            {toggle("Compact spacing", "compact")}
          </>
        )}
        {section === "Editor" && (
          <>
            {pick("Font family", "font", [
              "monospace",
              "DejaVu Sans Mono",
              "Liberation Mono",
              "sans-serif",
            ])}
            {pick(
              "Font size · px",
              "size",
              Array.from({ length: 13 }, (_, i) => 12 + i),
            )}
            {pick(
              "Tab size",
              "tabs",
              [2, 4, 8],
              "Tab leaves the editor. Indentation uses spaces.",
            )}
            {toggle("Word wrap", "wrap")}
            {toggle("Minimap", "map")}
            {pick("Editor theme", "syntax", [
              "Adaptive",
              "Dark",
              "Light",
              "Plain",
            ])}
          </>
        )}
        {section === "Languages" && (
          <>
            {pick("Default for new drafts", "language", ["Python", "Kotlin"])}
            {path("Python 3", "python")}
            {path("Kotlin compiler", "compiler")}
            {path("Java runtime", "java")}
            {pick(
              "Kotlin JVM target",
              "target",
              ["1.8", "17", "21"],
              "K2JVMCompiler Main.kt -include-runtime -d main.jar -jvm-target " +
                p.target +
                (p.warnings === "Default" ? "" : " " + p.warnings),
            )}
            {pick("Kotlin compiler warnings", "warnings", [
              "Default",
              "-Werror",
              "-nowarn",
            ])}
            {pick(
              "Execution limit · seconds",
              "seconds",
              [2, 5, 10],
              "Compilation has a separate 30 second limit.",
            )}
            <p>
              Use system paths or leave blank for discovery. Local tests require
              systemd user services, cgroup v2 and bubblewrap. 1 GiB memory · 64
              tasks · 64 KiB per output stream.
            </p>
          </>
        )}
        {section === "Integrations" && (
          <>
            {row(
              "Codeforces · " + (account ?? "Guest"),
              <button onClick={changeHandle}>Change handle</button>,
              "Public tracking only · No authenticated session",
            )}
            {row(
              "Public API diagnostics",
              <button disabled={!syncAll} onClick={syncAll}>
                Sync all
              </button>,
              diagnostics,
            )}
            <p>
              Sync all refreshes the profile, full public history and
              problemset. HTTPS uses system trust and the app’s proxy
              environment.
            </p>
            <h2>WakaTime</h2>
            {row(
              cli || "Checking CLI…",
              <button disabled={waiting} onClick={() => action("discover")}>
                Check CLI
              </button>,
              status,
            )}
            <details>
              <summary>Install official CLI</summary>
              <p>
                Download v2.28.5 from GitHub for Linux x86_64, verify SHA-256
                and install a private copy for Forces. This takes priority over
                shared installations.
              </p>
              <button disabled={waiting} onClick={() => action("install")}>
                Download and install
              </button>
            </details>
            {row(
              "API key",
              <select
                value={p.vault ? "private" : "shared"}
                onChange={(e) => set({ vault: e.target.value === "private" })}
              >
                <option value="shared">Existing CLI config</option>
                <option value="private">Secret Service</option>
              </select>,
              "Private keys use a native prompt and separate offline queue.",
            )}
            <div className="row">
              <button disabled={waiting} onClick={() => action("configure")}>
                Set private key
              </button>
              <button disabled={waiting} onClick={() => action("forget")}>
                Remove private key
              </button>
            </div>
            {row(
              "Project name",
              <input
                maxLength={64}
                placeholder="Forces"
                value={p.project}
                onChange={(e) => set({ project: e.target.value })}
              />,
              "Fallback when the CLI cannot detect a project",
            )}
            {toggle(
              "Track editor activity",
              "tracking",
              "Sends time, pseudonymous filename, language, project and CLI metadata to your configured service. Offline events may sync later, even after disabling. Draft contents stay local.",
            )}
            <div className="row">
              <button onClick={() => action("dashboard")} disabled={waiting}>
                Open dashboard <ExternalLink />
              </button>
              <small role="status">{waiting ? "Working…" : note}</small>
            </div>
          </>
        )}
        {section === "Keybindings" && (
          <>
            <p>
              Focus a shortcut and press Ctrl or Alt with a letter or digit.
              Shift is optional.
            </p>
            {Object.entries(p.keys).map(([name, value]) =>
              row(
                name,
                <input
                  readOnly
                  value={value}
                  onKeyDown={(e) => {
                    const key = chord(e.nativeEvent);
                    if (!key) return;
                    e.preventDefault();
                    e.stopPropagation();
                    const other = usedBy(p.keys, name, key);
                    if (other) {
                      warn(key + " is used by " + other);
                      return;
                    }
                    warn("");
                    set({ keys: { ...p.keys, [name]: key } });
                  }}
                />,
              ),
            )}
            <div className="row">
              <button
                onClick={() => {
                  set({ keys: bindings });
                  warn("");
                }}
              >
                Reset to defaults
              </button>
              <small role="alert">{conflict}</small>
            </div>
          </>
        )}
        {section === "About" && (
          <>
            <div className="identity">
              <Brand />
              <div>
                <h2>A better space to think.</h2>
                <small>0.2.0 · Linux desktop</small>
                <br />
                Unofficial Codeforces client · Personal, non-commercial project
              </div>
            </div>
            <p>
              Developed entirely with OpenAI Codex under human direction. Forces
              is independent of Codeforces and OpenAI. Neither organization
              endorses this project.
            </p>
            {row("Concept, product direction and testing", <b>Yue3448</b>)}
            {row("Implementation", <b>OpenAI Codex</b>)}
            {row("Repository", <code>github.com/Yue3448/Forces</code>)}
            {row(
              "License",
              <span>No project license declared</span>,
              "shadcn/ui button · MIT",
            )}
            <h2>Known limitations</h2>
            <p>
              Official statements unavailable. Manual submissions. Codeforces
              alone judges solutions. History covers publicly visible
              submissions. Syntax highlighting only, without language servers.
            </p>
            <h2>Diagnostics</h2>
            <p>
              {total} cached problems · {cli} · Python{" "}
              {found.python ? "found" : "missing"} · Kotlin{" "}
              {found.compiler ? "found" : "missing"} · Java{" "}
              {found.java ? "found" : "missing"}
            </p>
          </>
        )}
      </section>
    </div>
  );
}

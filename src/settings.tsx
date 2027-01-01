import { codeLanguageIdFromLocal, localCodeLanguages } from "./code-language";
import { CodeLanguagePicker } from "./code-language-picker";
import { ScalingSettings, ScaleControl } from "./scaling";
import { SnippetManager } from "./editor-snippets";
import { editorResetDefaults, languageProviders } from "./editor-config";
import { version } from "../package.json";
import { useInterfaceText } from "./i18n";
import { LanguageSelector } from "./language-selector";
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
  const tr = useInterfaceText();
  const [section, show] = useState<Section>(initial);
  const [found, report] = useState<Record<string, string>>({});
  const [note, say] = useState("");
  const [cli, detect] = useState("");
  const [waiting, wait] = useState(false);
  const [conflict, warn] = useState("");
  const { python, pypy, compiler, java } = p;
  useEffect(() => {
    let live = true;
    const timer = setTimeout(
      () =>
        helper<Record<string, string>>("runner", {
          action: "discover",
          python,
          pypy,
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
  }, [python, pypy, compiler, java]);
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
          {tr(label)}
          {hint && <small>{tr(hint)}</small>}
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
          <option key={c} value={c}>
            {tr(String(c))}
          </option>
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
  function path(label: string, key: "python" | "pypy" | "compiler" | "java") {
    return row(
      label,
      <input
        placeholder={tr("Auto")}
        value={p[key]}
        onChange={(e) => set({ [key]: e.target.value })}
      />,
      found[key] ?? "Unavailable",
    );
  }
  return (
    <div className="preferences">
      <div className="row tabs" role="tablist">
        {(Object.keys(sections) as Section[]).map((name) => {
          const Icon = sections[name];
          return (
            <button
              key={name}
              aria-pressed={section === name}
              onClick={() => show(name)}
            >
              <Icon />
              {tr(name)}
            </button>
          );
        })}
      </div>
      {section === "Appearance" && (
        <section>
          <ScalingSettings prefs={p} set={set} />
        </section>
      )}
      <section>
        <h2>{tr(section)}</h2>
        {section === "General" && (
          <>
            <LanguageSelector
              value={p.interfaceLocale}
              onChange={(interfaceLocale) => set({ interfaceLocale })}
            />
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
                {tr("Clear catalog")}
              </button>,
              tr("{count} cached problems · Keeps history and drafts", {
                count: total.toLocaleString(p.interfaceLocale),
              }),
            )}
          </>
        )}
        {section === "Appearance" && (
          <>
            {row(
              "Theme",
              <select value={theme} onChange={switchTheme}>
                <option value="dark">{tr("Dark")}</option>
                <option value="light">{tr("Light")}</option>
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
            <h3>{tr("Appearance")}</h3>
            {pick("Font family", "font", [
              "monospace",
              "DejaVu Sans Mono",
              "Liberation Mono",
              "JetBrains Mono",
              "Fira Code",
              "sans-serif",
            ])}
            <div className="setting scale-setting">
              {tr("Editor font size")}
              <ScaleControl scale="size" prefs={p} set={set} slider />
            </div>
            {pick("Line height", "lineHeight", [1.2, 1.4, 1.5, 1.6, 1.8, 2.0])}
            {toggle("Line numbers", "lineNumbers")}
            {toggle("Word wrap", "wrap")}
            {toggle("Indentation guides", "indentGuides")}
            {toggle("Active line highlighting", "activeLine")}
            {toggle(
              "Rainbow brackets",
              "rainbowBrackets",
              "Color nested (), [] and {} using the syntax tree.",
            )}
            {toggle("Minimap", "map")}
            {pick("Editor theme", "syntax", [
              "Adaptive",
              "Dark",
              "Light",
              "Plain",
            ])}

            <h3>{tr("Editing")}</h3>
            {toggle("Automatic bracket completion", "autoCloseBrackets")}
            {toggle("Automatic quote completion", "autoCloseQuotes")}
            {toggle("Bracket matching", "bracketMatching")}
            {toggle("Automatic indentation", "autoIndent")}
            {pick(
              "Tab size",
              "tabs",
              [2, 4, 8],
              "Tab accepts an active completion or indents the line. Shift+Tab outdents. Press Escape then Tab to leave the editor.",
            )}
            {toggle("Insert spaces", "insertSpaces")}
            {toggle("Code folding", "codeFolding")}
            <p className="editor-shortcuts-hint">
              {tr(
                "Ctrl+F Find · Ctrl+H Replace · Ctrl+]/[ Indent · Ctrl+/ Comment · Alt+↑/↓ Move line · Ctrl+Shift+D Duplicate · Ctrl+Alt+↑/↓ Multi-cursor · Ctrl+Space Complete",
              )}
            </p>

            <h3>{tr("Intelligence")}</h3>
            {toggle(
              "Autocompletion",
              "autocompletion",
              "Identifier-only popup after 2 characters (300ms delay) or Ctrl+Space. Accept with Tab or click. No AI or snippet expansion.",
            )}
            {toggle("Completion while typing", "activateOnTyping")}
            <p>
              {tr(
                "Use Snippets below the editor to insert a template. Ctrl+G jumps to a line.",
              )}
            </p>
            <SnippetManager prefs={p} set={set} />

            <h3>{tr("Language tools")}</h3>
            {languageProviders.map((provider) =>
              row(
                provider.language,
                <span className="provider-badge">
                  {tr(provider.status === "ready" ? "Ready" : "Unavailable")}
                </span>,
                provider.note,
              ),
            )}
            {row(
              "Ruff linting and formatting",
              <span className="provider-badge">{tr("Deferred")}</span>,
              "Planned for a separate backend phase.",
            )}
            {row(
              "Language servers (LSP)",
              <span className="provider-badge">{tr("Deferred")}</span>,
              "Planned separately for Pyright, clangd, rust-analyzer and Kotlin.",
            )}
            <div className="row">
              <button
                type="button"
                onClick={() => set({ ...editorResetDefaults })}
              >
                {tr("Restore defaults")}
              </button>
            </div>
          </>
        )}
        {section === "Languages" && (
          <>
            <div className="setting">
              <span>{tr("Default for new drafts")}</span>
              <CodeLanguagePicker
                value={codeLanguageIdFromLocal(p.language)}
                options={localCodeLanguages}
                showExtension={false}
                ariaLabel={tr("Default for new drafts")}
                onChange={(languageId) =>
                  set({
                    language: languageId === "kotlin" ? "Kotlin" : "Python",
                  })
                }
              />
            </div>
            {path("Python 3", "python")}
            {path("PyPy 3", "pypy")}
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
              {tr(
                "Use system paths or leave blank for discovery. Local tests require systemd user services, cgroup v2 and bubblewrap. 1 GiB memory · 64 tasks · 64 KiB per output stream.",
              )}
            </p>
          </>
        )}
        {section === "Integrations" && (
          <>
            {row(
              "Codeforces · " + (account ?? tr("Guest")),
              <button onClick={changeHandle}>{tr("Change handle")}</button>,
              "Public tracking only · No authenticated session",
            )}
            {row(
              "Public API diagnostics",
              <button disabled={!syncAll} onClick={syncAll}>
                {tr("Sync all")}
              </button>,
              diagnostics,
            )}
            <p>
              {tr(
                "Sync all refreshes the profile, full public history and problemset. HTTPS uses system trust and the app’s proxy environment.",
              )}
            </p>
            <h2>WakaTime</h2>
            {row(
              cli || "Checking CLI…",
              <button disabled={waiting} onClick={() => action("discover")}>
                {tr("Check CLI")}
              </button>,
              status,
            )}
            <details>
              <summary>{tr("Install official CLI")}</summary>
              <p>
                {tr(
                  "Download v2.28.5 from GitHub for Linux x86_64, verify SHA-256 and install a private copy for Forces. This takes priority over shared installations.",
                )}
              </p>
              <button disabled={waiting} onClick={() => action("install")}>
                {tr("Download and install")}
              </button>
            </details>
            {row(
              "API key",
              <select
                value={p.vault ? "private" : "shared"}
                onChange={(e) => set({ vault: e.target.value === "private" })}
              >
                <option value="shared">{tr("Existing CLI config")}</option>
                <option value="private">Secret Service</option>
              </select>,
              "Private keys use a native prompt and separate offline queue.",
            )}
            <div className="row">
              <button disabled={waiting} onClick={() => action("configure")}>
                {tr("Set private key")}
              </button>
              <button disabled={waiting} onClick={() => action("forget")}>
                {tr("Remove private key")}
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
                {tr("Open dashboard")} <ExternalLink />
              </button>
              <small role="status">{tr(waiting ? "Working…" : note)}</small>
            </div>
          </>
        )}
        {section === "Keybindings" && (
          <>
            <p>
              {tr(
                "Focus a shortcut and press Ctrl or Alt with a letter or digit. Shift is optional.",
              )}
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
                      warn(
                        tr("{key} is used by {action}", {
                          key,
                          action: tr(other),
                        }),
                      );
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
                {tr("Reset to defaults")}
              </button>
              <small role="alert">{conflict}</small>
            </div>
          </>
        )}
        {section === "About" && (
          <>
            <div className="identity">
              <Brand />
              <div className="identity-meta">
                <h2>{tr("A better space to think.")}</h2>
                <div className="row identity-badges">
                  <span className="version-pill">
                    {import.meta.env.VITE_FORCES_VERSION || version}
                  </span>
                  <small>{tr("Linux desktop")}</small>
                </div>
                <small>
                  {tr(
                    "Unofficial Codeforces client · Personal, non-commercial project",
                  )}
                </small>
              </div>
            </div>
            <p>
              {tr(
                "Developed entirely with OpenAI Codex under human direction. Forces is independent of Codeforces and OpenAI. Neither organization endorses this project.",
              )}
            </p>
            {row("Concept, product direction and testing", <b>Yue3448</b>)}
            {row("Implementation", <b>OpenAI Codex</b>)}
            {row("Repository", <code>github.com/Yue3448/Forces</code>)}
            {row(
              "License",
              <span>{tr("No project license declared")}</span>,
              "shadcn/ui button · MIT",
            )}
            <h2>{tr("Known limitations")}</h2>
            <p>
              {tr(
                "Local statement imports only. Manual submissions. Codeforces alone judges solutions. History covers publicly visible submissions. Syntax highlighting only, without language servers.",
              )}
            </p>
            <h2>{tr("Diagnostics")}</h2>
            <p>
              {tr("{count} cached problems", { count: total })} · {tr(cli)} ·
              Python {tr(found.python ? "found" : "missing")} · PyPy{" "}
              {tr(found.pypy ? "found" : "missing")} · Kotlin{" "}
              {tr(found.compiler ? "found" : "missing")} · Java{" "}
              {tr(found.java ? "found" : "missing")}
            </p>
          </>
        )}
      </section>
    </div>
  );
}

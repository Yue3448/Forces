import { defaultLocale, type InterfaceLocale } from "./languages";
import { invoke } from "@tauri-apps/api/core";
import type { Submission } from "./state";
import { editorExtraDefaults } from "./editor-config";
export type Language = "Python" | "Kotlin";
export type FileInfo = { file: string; language: Language };
type Events = {
  opened: FileInfo;
  activity: FileInfo;
  modified: FileInfo;
  saved: FileInfo & { explicit: boolean };
  problem: { id: string };
  tested: FileInfo & { status: string };
  submission: FileInfo;
  verdict: Pick<
    Submission,
    "id" | "verdict" | "testset" | "programmingLanguage"
  >;
};
export function eventBus() {
  const listeners = new Map<keyof Events, Set<(data: never) => void>>();
  return {
    on<K extends keyof Events>(name: K, handler: (data: Events[K]) => void) {
      const set = listeners.get(name) ?? new Set();
      listeners.set(name, set);
      set.add(handler);
      return () => {
        set.delete(handler);
      };
    },
    emit<K extends keyof Events>(name: K, data: Events[K]) {
      for (const fn of listeners.get(name) ?? []) {
        try {
          fn(Object.freeze({ ...data }) as never);
        } catch {
          /* Subscribers cannot interrupt editing. */
        }
      }
    },
  };
}
export const events = eventBus();
export function heartbeatGate() {
  let last = "",
    at = -Infinity;
  return (info: FileInfo, write: boolean, now: number) => {
    const file = info.file + info.language;
    if (last === file && now - at < (write ? 1000 : 120000)) return false;
    last = file;
    at = now;
    return true;
  };
}
export const helper = <T>(service: "runner" | "waka", request: object) =>
  invoke<T>("helper", { service, request });
export const waka = (action: string, extra: object = {}) =>
  helper<string>("waka", { action, ...extra });
export const bindings = {
  Commands: "Ctrl+K",
  Sidebar: "Ctrl+B",
  Focus: "Ctrl+Shift+F",
  Save: "Ctrl+S",
  "Run selected": "Alt+R",
  "Run all": "Alt+Shift+R",
  Home: "Alt+1",
  Problemset: "Alt+2",
  Workspace: "Alt+3",
  Submissions: "Alt+4",
  Analytics: "Alt+5",
  Notebook: "Alt+6",
  Settings: "Alt+7",
};
export function chord(e: KeyboardEvent) {
  if (e.metaKey || e.isComposing || !(e.altKey || e.ctrlKey)) return "";
  let key = "";
  if (/^[a-z0-9]$/i.test(e.key)) {
    key = e.key.toUpperCase();
  } else if (/^Key([A-Z])$/.test(e.code)) {
    key = e.code.slice(3);
  } else if (/^Digit([0-9])$/.test(e.code)) {
    key = e.code.slice(5);
  } else {
    return "";
  }
  return (
    (e.ctrlKey ? "Ctrl+" : "") +
    (e.altKey ? "Alt+" : "") +
    (e.shiftKey ? "Shift+" : "") +
    key
  );
}
export const defaults = {
  interfaceLocale: defaultLocale as InterfaceLocale,
  start: "Home",
  syncOnStart: true,
  catalog: true,
  accent: "Iris",
  ui: "system-ui",
  compact: false,
  sidebarCollapsed: false,
  interfaceScale: 100,
  statementScale: 100,
  size: 15,
  width: 42,
  wrap: false,
  font: "monospace",
  tabs: 4,
  map: false,
  syntax: "Adaptive",
  ...editorExtraDefaults,
  language: "Python" as Language,
  python: "",
  pypy: "",
  compiler: "",
  java: "",
  target: "17",
  warnings: "Default",
  seconds: 5,
  tracking: false,
  vault: false,
  project: "Forces",
  keys: bindings,
};
export type Preferences = typeof defaults;
export type Change = (patch: Partial<Preferences>) => void;
export function tools(p: Preferences) {
  return {
    python: p.python,
    pypy: p.pypy,
    compiler: p.compiler,
    java: p.java,
  };
}
export function conflict(keys: typeof bindings, name: string, key: string) {
  if (/^Ctrl\+(Alt\+)?(Shift\+)?0$/.test(key)) return "Scaling and Readability";
  if (key === "Ctrl+G") return "the editor";
  const other = Object.entries(keys).find(([n, v]) => name !== n && v === key);
  return (
    other?.[0] ??
    (/^Ctrl\+(Shift\+)?[ACVXYZ]$/.test(key) ? "the editor" : undefined)
  );
}
export function codeforcesLanguage(label: string) {
  if (/^Kotlin\b/i.test(label)) return "Kotlin";
  if (/^Python 3/i.test(label)) return "Python";
}

export function subscribeActivity(
  bus: ReturnType<typeof eventBus>,
  send: (info: FileInfo, write: boolean) => void,
  now = () => performance.now(),
) {
  const allow = heartbeatGate();
  function beat({ file, language }: FileInfo, write = false) {
    const info = { file, language };
    if (allow(info, write, now())) send(info, write);
  }
  const off = [
    bus.on("modified", beat),
    bus.on("activity", beat),
    bus.on("saved", (e) => {
      if (e.explicit) beat(e, true);
    }),
  ];
  return () => off.forEach((fn) => fn());
}

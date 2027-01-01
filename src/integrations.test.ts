import { expect, it, vi } from "vitest";
import {
  bindings,
  chord,
  codeforcesLanguage,
  conflict,
  defaults,
  eventBus,
  subscribeActivity,
  type FileInfo,
} from "./integrations";
import { russian } from "./russian";
const file: FileInfo = { file: "abc", language: "Python" };
it("isolates observers and removes subscriptions", () => {
  const bus = eventBus(),
    observer = vi.fn();
  bus.on("opened", () => {
    throw Error();
  });
  const stop = bus.on("opened", observer);
  bus.emit("opened", file);
  stop();
  bus.emit("opened", file);
  expect(observer).toHaveBeenCalledExactlyOnceWith(file);
});
it("tracks edits and navigation only while subscribed, without counting autosave twice", () => {
  expect(defaults.tracking).toBe(false);
  const bus = eventBus(),
    send = vi.fn();
  let time = 0;
  const stop = subscribeActivity(bus, send, () => time);
  bus.emit("opened", file);
  bus.emit("tested", { ...file, status: "exit 0" });
  expect(send).not.toHaveBeenCalled();
  bus.emit("modified", file);
  bus.emit("saved", { ...file, explicit: false });
  time = 119999;
  bus.emit("activity", file);
  expect(send).toHaveBeenCalledExactlyOnceWith(file, false);
  time++;
  bus.emit("modified", file);
  time += 5000;
  bus.emit("saved", { ...file, explicit: true });
  bus.emit("saved", { ...file, explicit: true });
  expect(send).toHaveBeenLastCalledWith(file, true);
  bus.emit("modified", { ...file, language: "Kotlin" });
  stop();
  time += 200000;
  bus.emit("modified", file);
  expect(send).toHaveBeenCalledTimes(4);
});
it("detects duplicate shortcuts and protects editing", () => {
  expect(conflict(bindings, "Focus", "Ctrl+K")).toBe("Commands");
  expect(conflict(bindings, "Save", "Ctrl+C")).toBe("the editor");
  expect(conflict(bindings, "Save", "Ctrl+Z")).toBe("the editor");
  expect(conflict(bindings, "Save", "Ctrl+B")).toBe("Sidebar");
  expect(conflict(bindings, "Focus", "Ctrl+Shift+F")).toBeUndefined();
});
it("maps sidebar shortcut across Latin and Cyrillic keyboard layouts", () => {
  expect(defaults.sidebarCollapsed).toBe(false);
  expect(bindings.Sidebar).toBe("Ctrl+B");
  const latin = {
    metaKey: false,
    isComposing: false,
    altKey: false,
    ctrlKey: true,
    shiftKey: false,
    key: "b",
    code: "KeyB",
  } as KeyboardEvent;
  const cyrillic = { ...latin, key: "и", code: "KeyB" } as KeyboardEvent;
  expect(chord(latin)).toBe("Ctrl+B");
  expect(chord(cyrillic)).toBe("Ctrl+B");
  expect(russian["Collapse sidebar"]).toBeTruthy();
  expect(russian["Expand sidebar"]).toBeTruthy();
  expect(russian.Sidebar).toBeTruthy();
});
it("maps display labels without assuming form IDs or conflating PyPy", () => {
  expect(codeforcesLanguage("Kotlin 1.9")).toBe("Kotlin");
  expect(codeforcesLanguage("Python 3.13")).toBe("Python");
  expect(codeforcesLanguage("PyPy 3")).toBeUndefined();
});

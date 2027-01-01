// @vitest-environment jsdom
import { it, expect, vi } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { invoke } from "@tauri-apps/api/core";
import { ClipboardInspector, markers } from "./clipboard-inspector";
vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

it("reports structural evidence without interpreting markup in code or comments", () => {
  const summary = markers(
    '<mjx-container aria-label="a_i"><math><semantics><msub></msub><annotation encoding="application/x-tex">a_i</annotation></semantics></math><span aria-hidden="true" style="vertical-align:sub">i</span><script type="math/tex">a_i</script></mjx-container><!-- <sup>9</sup> -->',
  );
  for (const name of [
    "MathJax",
    "aria-label",
    "msub",
    "TeX annotation",
    "CSS vertical-align",
    "aria-hidden",
    "math/tex",
  ])
    expect(summary).toContain(name + " × 1");
  expect(summary).not.toContain("sup");
});

it("reads on request, isolates the browser slots and drops both on close", async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const host = document.createElement("div");
  const root = createRoot(host);
  act(() => root.render(<ClipboardInspector />));
  const dialog = host.querySelector("dialog")!;
  dialog.showModal = vi.fn();
  dialog.close = () => {
    dialog.dispatchEvent(new Event("close"));
  };
  const click = async (label: string) =>
    act(async () =>
      Array.from(host.querySelectorAll("button"))
        .find((b) => b.textContent === label)!
        .click(),
    );
  const html = '<img src="https://invalid.example"><sup>9</sup>';
  vi.mocked(invoke)
    .mockResolvedValueOnce({
      targets: ["text/html"],
      formats: [{ name: "text/html", text: html, bytes: html.length }],
    })
    .mockResolvedValueOnce({
      targets: ["UTF8_STRING"],
      formats: [{ name: "UTF8_STRING", text: "≤109\r\n", bytes: 8 }],
    });
  await click("Clipboard diagnostics");
  expect(invoke).not.toHaveBeenCalled();
  await click("Read clipboard");
  expect(host.querySelector("pre")?.textContent).toBe(html);
  expect(host.querySelector("img")).toBeNull();
  await click("Chromium");
  expect(host.querySelector("pre")).toBeNull();
  await click("Read clipboard");
  await click("Show Unicode escapes");
  expect(host.querySelector("pre")?.textContent).toContain("\\u2264109\\r\\n");
  await click("Clear snapshot");
  expect(host.querySelector("pre")).toBeNull();
  await click("Firefox");
  expect(host.querySelector("pre")?.textContent).toBe(html);
  await click("Close");
  await click("Clipboard diagnostics");
  expect(host.querySelector("pre")).toBeNull();
  expect(invoke).toHaveBeenCalledTimes(2);
  expect(invoke).toHaveBeenCalledWith("inspect_statement_clipboard");
  act(() => root.unmount());
});

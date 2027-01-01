// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  codeLanguages,
  defaultRuntimeFor,
  localCodeLanguages,
  resolveCodeLanguage,
  resolveRuntime,
  runtimeAvailability,
  runtimesForLanguage,
  type CodeLanguageId,
} from "./code-language";
import { CodeLanguagePicker, RuntimePicker } from "./code-language-picker";
import { InterfaceLocaleContext } from "./i18n";
import { russian } from "./russian";

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let cleanup: (() => void) | undefined;

afterEach(() => {
  cleanup?.();
  cleanup = undefined;
  document.body.innerHTML = "";
});

function mount(node: React.ReactNode) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => {
    root.render(node);
  });
  cleanup = () => {
    act(() => {
      root.unmount();
    });
    container.remove();
  };
  return container;
}

describe("code language and runtime helpers", () => {
  it("lists Codeforces languages with unique IDs and bundled icons", () => {
    const ids = codeLanguages.map((lang) => lang.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(
      expect.arrayContaining([
        "python",
        "cpp",
        "c",
        "kotlin",
        "java",
        "csharp",
        "rust",
        "go",
        "javascript",
        "ruby",
        "php",
        "haskell",
        "ocaml",
        "pascal",
        "scala",
        "d",
        "perl",
      ]),
    );
    expect(codeLanguages.every((lang) => Boolean(lang.icon))).toBe(true);
    expect(localCodeLanguages.map((lang) => lang.id)).toEqual([
      "python",
      "kotlin",
    ]);
  });

  it("resolves valid runtimes per language and falls back safely", () => {
    expect(resolveCodeLanguage(undefined, "Kotlin").id).toBe("kotlin");
    expect(resolveCodeLanguage("cpp", "Python").id).toBe("cpp");
    expect(resolveCodeLanguage("unknown", "Python").id).toBe("python");

    expect(defaultRuntimeFor("python", "21")).toBe("python3");
    expect(defaultRuntimeFor("cpp", "17")).toBe("gnu-cpp23");
    expect(defaultRuntimeFor("kotlin", "21")).toBe("kotlin-jvm-21");
    expect(defaultRuntimeFor("kotlin", "1.8")).toBe("kotlin-jvm-1.8");
    expect(defaultRuntimeFor("kotlin", "17")).toBe("kotlin-jvm-17");

    expect(resolveRuntime("python", "pypy3", "17").id).toBe("pypy3");
    expect(resolveRuntime("python", "kotlin-jvm-21", "17").id).toBe("python3");
    expect(resolveRuntime("cpp", "pypy3", "21").id).toBe("gnu-cpp23");
    expect(resolveRuntime("kotlin", "kotlin-jvm-1.8", "21").jvmTarget).toBe(
      "1.8",
    );
    expect(runtimesForLanguage("python").map((r) => r.id)).toEqual([
      "python3",
      "pypy3",
      "python2",
      "pypy2",
    ]);
    expect(runtimesForLanguage("cpp").map((r) => r.id)).toContain("gnu-cpp23");
    expect(runtimesForLanguage("cpp").map((r) => r.id)).toContain(
      "clang-cpp20",
    );
    expect(runtimesForLanguage("kotlin").map((r) => r.id)).toEqual([
      "kotlin-jvm-21",
      "kotlin-jvm-17",
      "kotlin-jvm-1.8",
    ]);
  });

  it("reports local availability accurately for runnable and target-only profiles", () => {
    const py = resolveRuntime("python", "python3", "17");
    const pypy = resolveRuntime("python", "pypy3", "17");
    const py2 = resolveRuntime("python", "python2", "17");
    const cpp = resolveRuntime("cpp", "gnu-cpp23", "17");
    const kt = resolveRuntime("kotlin", "kotlin-jvm-21", "21");

    expect(runtimeAvailability(py, { python: "/usr/bin/python3" })).toEqual({
      kind: "ready",
      path: "/usr/bin/python3",
    });
    expect(runtimeAvailability(pypy, { python: "/usr/bin/python3" })).toEqual({
      kind: "missing",
      path: undefined,
    });
    expect(runtimeAvailability(py2, { python: "/usr/bin/python3" })).toEqual({
      kind: "target",
    });
    expect(runtimeAvailability(cpp, { python: "/usr/bin/python3" })).toEqual({
      kind: "target",
    });
    expect(runtimeAvailability(kt, { compiler: "/usr/bin/kotlinc" })).toEqual({
      kind: "missing",
      path: undefined,
    });
    expect(
      runtimeAvailability(kt, {
        compiler: "/usr/bin/kotlinc",
        java: "/usr/bin/java",
      }),
    ).toEqual({
      kind: "ready",
      path: "/usr/bin/kotlinc",
    });
  });

  it("includes Russian translations for expanded runtime picker strings", () => {
    expect(russian["Compiler or interpreter"]).toBeTruthy();
    expect(russian["Python interpreters"]).toBeTruthy();
    expect(russian["C++ compilers"]).toBeTruthy();
    expect(russian["Rust compilers"]).toBeTruthy();
    expect(russian["Java compilers"]).toBeTruthy();
    expect(russian["Not installed locally"]).toBeTruthy();
    expect(russian["Codeforces target only"]).toBeTruthy();
  });
});

describe("CodeLanguagePicker and RuntimePicker", () => {
  it("renders language icons on programming languages and supports keyboard navigation", () => {
    const onChange = vi.fn<(lang: CodeLanguageId) => void>();
    const container = mount(
      <InterfaceLocaleContext.Provider value="en-GB">
        <CodeLanguagePicker value="python" onChange={onChange} />
      </InterfaceLocaleContext.Provider>,
    );

    const trigger = container.querySelector(
      'button[aria-haspopup="listbox"]',
    ) as HTMLButtonElement;
    expect(trigger.textContent).toContain("Python · .py");
    expect(trigger.querySelector("img.code-lang-icon")).not.toBeNull();

    act(() => {
      trigger.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
      );
    });
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    const options = container.querySelectorAll('[role="option"]');
    expect(options).toHaveLength(codeLanguages.length);
    for (const opt of options) {
      expect(opt.querySelector("img.code-lang-icon")).not.toBeNull();
    }
    expect(options[0].getAttribute("aria-selected")).toBe("true");

    act(() => {
      trigger.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
      );
    });
    expect(options[1].getAttribute("data-active")).toBe("true");

    act(() => {
      trigger.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
      );
    });
    expect(onChange).toHaveBeenCalledExactlyOnceWith("cpp");
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
  });

  it("closes on Escape and outside pointerdown without selecting", () => {
    const onChange = vi.fn();
    const container = mount(
      <InterfaceLocaleContext.Provider value="ru-RU">
        <CodeLanguagePicker value="python" onChange={onChange} />
      </InterfaceLocaleContext.Provider>,
    );
    const trigger = container.querySelector("button")!;
    act(() => {
      trigger.click();
    });
    expect(container.querySelector('[role="listbox"]')).not.toBeNull();

    act(() => {
      trigger.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      );
    });
    expect(container.querySelector('[role="listbox"]')).toBeNull();

    act(() => {
      trigger.click();
    });
    expect(container.querySelector('[role="listbox"]')).not.toBeNull();
    act(() => {
      document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    });
    expect(container.querySelector('[role="listbox"]')).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("renders NO icons inside RuntimePicker for Python interpreters", () => {
    const onChange = vi.fn();
    const container = mount(
      <InterfaceLocaleContext.Provider value="ru-RU">
        <RuntimePicker
          languageId="python"
          value="python3"
          found={{ python: "/usr/bin/python3" }}
          onChange={onChange}
        />
      </InterfaceLocaleContext.Provider>,
    );

    const trigger = container.querySelector("button")!;
    expect(trigger.textContent).toContain("Python 3");
    expect(trigger.querySelector("img")).toBeNull();
    expect(
      trigger.querySelector(".runtime-dot")?.getAttribute("data-status"),
    ).toBe("ready");

    act(() => {
      trigger.click();
    });
    expect(container.querySelectorAll("img")).toHaveLength(0);
    expect(container.textContent).toContain("Интерпретаторы Python");
    expect(container.textContent).toContain("/usr/bin/python3");
    expect(container.textContent).toContain("Не установлено локально");
    expect(container.textContent).toContain("Python 2.7");
    expect(container.textContent).toContain("PyPy 2.7");

    const options = container.querySelectorAll('[role="option"]');
    expect(options).toHaveLength(4);
    act(() => {
      (options[1] as HTMLElement).click();
    });
    expect(onChange).toHaveBeenCalledExactlyOnceWith("pypy3");
  });

  it("shows C++ compilers as target-only without icons", () => {
    const onChange = vi.fn();
    const container = mount(
      <InterfaceLocaleContext.Provider value="en-GB">
        <RuntimePicker
          languageId="cpp"
          value="gnu-cpp23"
          found={{ python: "/usr/bin/python3" }}
          onChange={onChange}
        />
      </InterfaceLocaleContext.Provider>,
    );

    const trigger = container.querySelector("button")!;
    expect(trigger.textContent).toContain("GNU G++23");
    expect(
      trigger.querySelector(".runtime-dot")?.getAttribute("data-status"),
    ).toBe("target");
    act(() => {
      trigger.click();
    });
    expect(container.querySelectorAll("img")).toHaveLength(0);
    expect(container.textContent).toContain("C++ compilers");
    expect(container.textContent).toContain("GNU G++20");
    expect(container.textContent).toContain("Clang++20");
    expect(container.textContent).toContain(
      "Codeforces target only. Local editing and execution support Python and Kotlin.",
    );

    const options = container.querySelectorAll('[role="option"]');
    expect(options).toHaveLength(6);
    act(() => {
      (options[1] as HTMLElement).click();
    });
    expect(onChange).toHaveBeenCalledExactlyOnceWith("gnu-cpp20");
  });

  it("shows Kotlin JVM compiler options without icons", () => {
    const onChange = vi.fn();
    const container = mount(
      <InterfaceLocaleContext.Provider value="en-GB">
        <RuntimePicker
          languageId="kotlin"
          value="kotlin-jvm-17"
          found={{ compiler: "/usr/bin/kotlinc", java: "/usr/bin/java" }}
          onChange={onChange}
        />
      </InterfaceLocaleContext.Provider>,
    );

    const trigger = container.querySelector("button")!;
    expect(trigger.textContent).toContain("JVM 17");
    act(() => {
      trigger.click();
    });
    expect(container.querySelectorAll("img")).toHaveLength(0);
    expect(container.textContent).toContain("Kotlin compilers");
    expect(container.textContent).toContain("K2JVMCompiler · -jvm-target 21");
    expect(container.textContent).toContain("K2JVMCompiler · -jvm-target 17");
    expect(container.textContent).toContain("K2JVMCompiler · -jvm-target 1.8");
    const options = container.querySelectorAll('[role="option"]');
    expect(options).toHaveLength(3);
    act(() => {
      (options[0] as HTMLElement).click();
    });
    expect(onChange).toHaveBeenCalledExactlyOnceWith("kotlin-jvm-21");
  });
});

import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { InterfaceLocaleContext } from "./i18n";
import { bindings, conflict, defaults } from "./integrations";
import { restoreScaling, ScalingSettings, zoomDirection } from "./scaling";

it("keeps the existing draft size when upgrading older preferences", () => {
  expect(restoreScaling({ size: 21 })).toEqual({
    size: 21,
    interfaceScale: 100,
    statementScale: 100,
  });
  expect(restoreScaling({ size: NaN })).toEqual({
    size: 15,
    interfaceScale: 100,
    statementScale: 100,
  });
});
it("clamps each stored preference independently", () => {
  expect(
    restoreScaling({ size: 45, interfaceScale: 210, statementScale: 250 }),
  ).toEqual({ size: 32, interfaceScale: 175, statementScale: 200 });
  expect(
    restoreScaling({ size: 0, interfaceScale: 0, statementScale: 0 }),
  ).toEqual({ size: 10, interfaceScale: 75, statementScale: 75 });
});
it("handles shifted plus, keypad keys and reset without consuming other commands", () => {
  const direction = (
    key: string,
    code: string,
    extra: Partial<KeyboardEvent> = {},
  ) =>
    zoomDirection({
      key,
      code,
      ctrlKey: true,
      metaKey: false,
      shiftKey: false,
      isComposing: false,
      getModifierState: () => false,
      ...extra,
    });
  expect(direction("+", "Equal", { shiftKey: true })).toBe(1);
  expect(direction("=", "Equal")).toBe(1);
  expect(direction("-", "Minus", { altKey: true })).toBe(-1);
  expect(direction("0", "Digit0")).toBe(0);
  expect(direction("Unidentified", "NumpadAdd")).toBe(1);
  expect(direction("Unidentified", "NumpadSubtract")).toBe(-1);
  expect(direction("Insert", "Numpad0")).toBe(0);
  expect(direction("+", "Equal", { ctrlKey: false })).toBeUndefined();
  expect(
    direction("+", "Equal", { getModifierState: () => true }),
  ).toBeUndefined();
  expect(direction("s", "KeyS")).toBeUndefined();
  for (const key of ["Ctrl+0", "Ctrl+Alt+0"])
    expect(conflict(bindings, "Save", key)).toBe("Scaling and Readability");
});
it("labels all three settings and their controls in Russian", () => {
  const markup = renderToStaticMarkup(
    <InterfaceLocaleContext.Provider value="ru-RU">
      <ScalingSettings prefs={defaults} set={() => {}} />
    </InterfaceLocaleContext.Provider>,
  );
  expect(markup.match(/type="range"/g)).toHaveLength(3);
  for (const label of [
    "Масштаб интерфейса",
    "Масштаб условия",
    "Размер шрифта редактора",
  ])
    expect(markup).toContain("Сбросить · " + label);
});

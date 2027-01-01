import { isTauri } from "@tauri-apps/api/core";
import { useLayoutEffect, useState } from "react";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { Minus, Plus } from "lucide-react";
import { useInterfaceText } from "./i18n";
import { defaults, type Preferences, type Change } from "./integrations";

const scales = {
  interfaceScale: {
    label: "Interface scale",
    min: 75,
    max: 175,
    step: 5,
    unit: "%",
  },
  statementScale: {
    label: "Statement scale",
    min: 75,
    max: 200,
    step: 5,
    unit: "%",
  },
  size: { label: "Editor font size", min: 10, max: 32, step: 1, unit: "px" },
};
type Scale = keyof typeof scales;

export function bounded(key: Scale, value: number) {
  const { min, max } = scales[key];
  return Number.isFinite(value)
    ? Math.min(max, Math.max(min, Math.round(value)))
    : defaults[key];
}

export function restoreScaling(p: Partial<Preferences>) {
  return {
    interfaceScale: bounded(
      "interfaceScale",
      p.interfaceScale ?? defaults.interfaceScale,
    ),
    statementScale: bounded(
      "statementScale",
      p.statementScale ?? defaults.statementScale,
    ),
    size: bounded("size", p.size ?? defaults.size),
  };
}

export function zoomDirection(
  e: Pick<
    KeyboardEvent,
    | "ctrlKey"
    | "metaKey"
    | "shiftKey"
    | "isComposing"
    | "getModifierState"
    | "key"
    | "code"
  >,
) {
  if (
    !e.ctrlKey ||
    e.metaKey ||
    e.isComposing ||
    e.getModifierState("AltGraph")
  )
    return;
  if (e.key === "+" || e.key === "=" || e.code === "NumpadAdd") return 1;
  if (e.key === "-" || e.code === "NumpadSubtract") return -1;
  if (
    e.key === "0" ||
    e.code === "Numpad0" ||
    (e.code === "Digit0" && !e.shiftKey)
  )
    return 0;
}

type Controls = { prefs: Preferences; set: Change };

function adjust({ prefs, set }: Controls, key: Scale, direction: number) {
  const value =
    direction === 0
      ? defaults[key]
      : bounded(key, prefs[key] + direction * scales[key].step);
  if (value !== prefs[key]) set({ [key]: value });
}

export function useScaling(prefs: Preferences, set: Change) {
  const [failed, report] = useState(false);
  const { interfaceScale } = prefs;
  useLayoutEffect(() => {
    if (!isTauri()) return;
    let active = true;
    getCurrentWebview()
      .setZoom(interfaceScale / 100)
      .then(
        () => {
          if (active) report(false);
        },
        () => {
          if (active) report(true);
        },
      );
    return () => {
      active = false;
    };
  }, [interfaceScale]);

  useLayoutEffect(() => {
    function wheel(e: WheelEvent) {
      if (!e.ctrlKey || !e.deltaY || !(e.target instanceof Element)) return;
      const key = e.target.closest(".source")
        ? "size"
        : e.target.closest("[data-statement-panel]")
          ? "statementScale"
          : null;
      if (!key) return;
      e.preventDefault();
      e.stopPropagation();
      adjust({ prefs, set }, key, -Math.sign(e.deltaY));
    }
    function keydown(e: KeyboardEvent) {
      const direction = zoomDirection(e);
      if (direction === undefined || e.defaultPrevented) return;
      if (
        e.target instanceof Element &&
        e.target.closest(".preferences input[readonly]")
      )
        return;
      if (e.altKey && !document.querySelector(".editor")) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      adjust({ prefs, set }, e.altKey ? "size" : "interfaceScale", direction);
    }
    window.addEventListener("wheel", wheel, { capture: true, passive: false });
    window.addEventListener("keydown", keydown, true);
    return () => {
      window.removeEventListener("wheel", wheel, true);
      window.removeEventListener("keydown", keydown, true);
    };
  }, [prefs, set]);
  return failed;
}

export function ScaleControl({
  scale,
  slider = false,
  ...controls
}: Controls & { scale: Scale; slider?: boolean }) {
  const tr = useInterfaceText();
  const { label, min, max, step, unit } = scales[scale];
  const value = controls.prefs[scale];
  const name = tr(label);
  const display = value + unit;
  return (
    <div className="scale-control" role="group" aria-label={name}>
      <button
        type="button"
        title={tr("Decrease {setting}", { setting: name })}
        disabled={value <= min}
        onClick={() => adjust(controls, scale, -1)}
      >
        <Minus />
      </button>
      {slider && (
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          aria-label={name}
          aria-valuetext={display}
          onChange={(e) =>
            controls.set({ [scale]: e.currentTarget.valueAsNumber })
          }
        />
      )}
      <button
        type="button"
        className="scale-value"
        title={tr("Reset {setting}", { setting: name })}
        onClick={() => adjust(controls, scale, 0)}
      >
        {display}
      </button>
      <button
        type="button"
        title={tr("Increase {setting}", { setting: name })}
        disabled={value >= max}
        onClick={() => adjust(controls, scale, 1)}
      >
        <Plus />
      </button>
    </div>
  );
}

export function ScalingSettings({ prefs, set }: Controls) {
  const tr = useInterfaceText();
  return (
    <>
      <h2>{tr("Scaling and Readability")}</h2>
      {(Object.keys(scales) as Scale[]).map((scale) => (
        <div className="setting scale-setting" key={scale}>
          <span>
            {tr(scales[scale].label)}
            <small>
              {scale === "interfaceScale"
                ? "Ctrl + / − / 0"
                : scale === "size"
                  ? "Ctrl Alt + / − / 0 · " + tr("Ctrl + wheel")
                  : tr("Ctrl + wheel")}
            </small>
          </span>
          <ScaleControl {...{ scale, prefs, set }} slider />
        </div>
      ))}
      <div className="row">
        <button onClick={() => set(restoreScaling(defaults))}>
          {tr("Reset to defaults")}
        </button>
      </div>
    </>
  );
}

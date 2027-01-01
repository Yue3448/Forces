import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import {
  codeLanguages,
  languageMeta,
  runtimesForLanguage,
  runtimeAvailability,
  type CodeLanguageId,
  type LanguageMeta,
  type RuntimeProfileId,
} from "./code-language";
import { useInterfaceText } from "./i18n";

function useListbox(
  count: number,
  selectedIndex: number,
  onPick: (i: number) => void,
) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(selectedIndex);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<(HTMLLIElement | null)[]>([]);
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    optionRefs.current[active]?.scrollIntoView?.({ block: "nearest" });
  }, [open, active]);

  function openMenu(index = selectedIndex) {
    setActive(Math.max(0, Math.min(count - 1, index)));
    setOpen(true);
  }

  function closeMenu(restoreFocus = false) {
    setOpen(false);
    if (restoreFocus) triggerRef.current?.focus();
  }

  function commit(index: number) {
    onPick(index);
    closeMenu(true);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLButtonElement>) {
    if (!open) {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        openMenu(selectedIndex);
      }
      return;
    }
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        setActive((prev) => (prev + 1) % count);
        break;
      case "ArrowUp":
        event.preventDefault();
        setActive((prev) => (prev - 1 + count) % count);
        break;
      case "Home":
        event.preventDefault();
        setActive(0);
        break;
      case "End":
        event.preventDefault();
        setActive(count - 1);
        break;
      case "Enter":
      case " ":
        event.preventDefault();
        commit(active);
        break;
      case "Escape":
        event.preventDefault();
        event.stopPropagation();
        closeMenu(true);
        break;
      case "Tab":
        closeMenu(false);
        break;
    }
  }

  return {
    open,
    active,
    setActive,
    rootRef,
    triggerRef,
    optionRefs,
    listId,
    toggle: () => (open ? closeMenu(false) : openMenu(selectedIndex)),
    commit,
    onKeyDown,
    optionId: (index: number) => `${listId}-opt-${index}`,
  };
}

export function CodeLanguagePicker({
  value,
  onChange,
  options = codeLanguages,
  showExtension = true,
  ariaLabel,
  className,
}: {
  value: CodeLanguageId;
  onChange: (languageId: CodeLanguageId) => void;
  options?: readonly LanguageMeta[];
  showExtension?: boolean;
  ariaLabel?: string;
  className?: string;
}) {
  const tr = useInterfaceText();
  const current = options.find((item) => item.id === value) ?? options[0];
  const selectedIndex = Math.max(
    0,
    options.findIndex((item) => item.id === value),
  );
  const list = useListbox(options.length, selectedIndex, (index) => {
    const next = options[index];
    if (next && next.id !== value) onChange(next.id);
  });

  return (
    <div
      ref={list.rootRef}
      className={className ? `code-picker ${className}` : "code-picker"}
    >
      <button
        ref={list.triggerRef}
        type="button"
        className="code-picker-trigger"
        aria-haspopup="listbox"
        aria-expanded={list.open}
        aria-controls={list.open ? list.listId : undefined}
        aria-activedescendant={
          list.open ? list.optionId(list.active) : undefined
        }
        aria-label={ariaLabel ?? tr("Draft language")}
        onClick={list.toggle}
        onKeyDown={list.onKeyDown}
      >
        <img
          src={current.icon}
          alt=""
          width="16"
          height="16"
          className="code-lang-icon"
        />
        <span className="code-picker-label">
          {current.name}
          {showExtension && ` · ${current.extension}`}
        </span>
        <ChevronDown
          aria-hidden="true"
          className="code-picker-chevron"
          data-open={list.open || undefined}
        />
      </button>
      {list.open && (
        <ul
          id={list.listId}
          role="listbox"
          aria-label={ariaLabel ?? tr("Draft language")}
          className="code-picker-menu code-language-menu"
        >
          {options.map((lang, index) => {
            const selected = lang.id === value;
            const focused = list.active === index;
            return (
              <li
                key={lang.id}
                ref={(el) => {
                  list.optionRefs.current[index] = el;
                }}
                id={list.optionId(index)}
                role="option"
                aria-selected={selected}
                data-active={focused || undefined}
                data-value={lang.id}
                className="code-picker-option"
                onPointerEnter={() => list.setActive(index)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => list.commit(index)}
              >
                <img
                  src={lang.icon}
                  alt=""
                  width="18"
                  height="18"
                  className="code-lang-icon"
                />
                <span className="code-picker-option-text">
                  <span className="code-picker-option-title">
                    {lang.name}
                    <small className="code-picker-ext">{lang.extension}</small>
                  </span>
                </span>
                {selected && (
                  <Check aria-hidden="true" className="code-picker-check" />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function RuntimePicker({
  languageId,
  value,
  found,
  onChange,
}: {
  languageId: CodeLanguageId;
  value: RuntimeProfileId;
  found: Record<string, string> | null;
  onChange: (runtime: RuntimeProfileId) => void;
}) {
  const tr = useInterfaceText();
  const options = runtimesForLanguage(languageId);
  const meta = languageMeta(languageId);
  const selectedIndex = Math.max(
    0,
    options.findIndex((item) => item.id === value),
  );
  const current = options[selectedIndex];
  const currentStatus = !current.localRunnable
    ? "target"
    : found === null
      ? "checking"
      : runtimeAvailability(current, found).kind;
  const currentPath =
    current.localRunnable && found !== null
      ? runtimeAvailability(current, found).path
      : undefined;

  const list = useListbox(options.length, selectedIndex, (index) => {
    const next = options[index];
    if (next && next.id !== value) onChange(next.id);
  });

  const statusTitle =
    currentStatus === "target"
      ? tr("Codeforces target only")
      : currentStatus === "checking"
        ? tr("Checking local runtimes…")
        : currentStatus === "ready"
          ? currentPath
            ? `${tr("Local")} · ${currentPath}`
            : tr("Ready")
          : tr("Not installed locally");

  return (
    <div ref={list.rootRef} className="code-picker runtime-picker">
      <button
        ref={list.triggerRef}
        type="button"
        className="code-picker-trigger"
        aria-haspopup="listbox"
        aria-expanded={list.open}
        aria-controls={list.open ? list.listId : undefined}
        aria-activedescendant={
          list.open ? list.optionId(list.active) : undefined
        }
        aria-label={tr("Compiler or interpreter")}
        title={`${current.label} · ${statusTitle}`}
        onClick={list.toggle}
        onKeyDown={list.onKeyDown}
      >
        <span
          aria-hidden="true"
          className="runtime-dot"
          data-status={currentStatus}
        />
        <span className="code-picker-label">{current.shortLabel}</span>
        <ChevronDown
          aria-hidden="true"
          className="code-picker-chevron"
          data-open={list.open || undefined}
        />
      </button>
      {list.open && (
        <div className="code-picker-menu runtime-picker-menu">
          <div className="runtime-menu-head">
            <span>{tr(meta.runtimesHeading)}</span>
            <small className="runtime-menu-tag">Codeforces</small>
          </div>
          <ul
            id={list.listId}
            role="listbox"
            aria-label={tr("Compiler or interpreter")}
            className="runtime-menu-list"
          >
            {options.map((profile, index) => {
              const selected = profile.id === value;
              const focused = list.active === index;
              const availability = !profile.localRunnable
                ? { kind: "target" as const, path: undefined }
                : found === null
                  ? { kind: "checking" as const, path: undefined }
                  : runtimeAvailability(profile, found);
              const detailText =
                availability.kind === "target"
                  ? tr(profile.detailKey)
                  : availability.kind === "checking"
                    ? tr("Checking local runtimes…")
                    : availability.kind === "ready"
                      ? availability.path && profile.languageId !== "kotlin"
                        ? `${tr("Local")} · ${availability.path}`
                        : tr(profile.detailKey)
                      : tr("Not installed locally");

              return (
                <li
                  key={profile.id}
                  ref={(el) => {
                    list.optionRefs.current[index] = el;
                  }}
                  id={list.optionId(index)}
                  role="option"
                  aria-selected={selected}
                  data-active={focused || undefined}
                  data-value={profile.id}
                  className="code-picker-option runtime-option"
                  onPointerEnter={() => list.setActive(index)}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => list.commit(index)}
                >
                  <span className="code-picker-option-text">
                    <span className="code-picker-option-title">
                      {profile.label}
                      <span className="runtime-kind-badge">
                        {tr(profile.kind)}
                      </span>
                    </span>
                    <small
                      className="runtime-option-detail"
                      title={detailText}
                      data-status={availability.kind}
                    >
                      <span
                        aria-hidden="true"
                        className="runtime-dot"
                        data-status={availability.kind}
                      />
                      <span>{detailText}</span>
                    </small>
                  </span>
                  {selected && (
                    <Check aria-hidden="true" className="code-picker-check" />
                  )}
                </li>
              );
            })}
          </ul>
          <p className="runtime-menu-note">
            {meta.localLanguage
              ? tr(
                  "Used locally when available. Choose the exact version manually on Codeforces.",
                )
              : tr(
                  "Codeforces target only. Local editing and execution support Python and Kotlin.",
                )}
          </p>
        </div>
      )}
    </div>
  );
}

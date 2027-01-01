import { useInterfaceText } from "./i18n";
export function Traceback({
  text,
  draft,
  jump,
}: {
  text: string;
  draft: string;
  jump: (line: number) => void;
}) {
  const tr = useInterfaceText();
  const lines = draft.split("\n").length;
  let links = 0;
  const parts = text.split(/(\n)/);
  let lastNonEmpty = -1;
  for (let i = parts.length - 1; i >= 0; i--) {
    if (parts[i] !== "\n" && parts[i].trim() !== "") {
      lastNonEmpty = i;
      break;
    }
  }
  return (
    <>
      {parts.map((part, i) => {
        if (part === "\n") return part;
        const match =
          /^ {2}File "(?:\/tmp\/)?main\.py", line ([1-9]\d{0,6})(?:, in .*)?$/.exec(
            part,
          );
        if (
          match &&
          !part.includes("\x1b") &&
          Number(match[1]) <= lines &&
          links < 50
        ) {
          links++;
          return (
            <button
              type="button"
              className="trace-line"
              key={i}
              title={tr("Go to line")}
              onClick={() => jump(Number(match[1]))}
            >
              {part}
            </button>
          );
        }
        if (part === "Traceback (most recent call last):") {
          return (
            <span className="trace-header" key={i}>
              {part}
            </span>
          );
        }
        if (i === lastNonEmpty && !part.startsWith(" ") && part.includes(":")) {
          return (
            <span className="trace-exception" key={i}>
              {part}
            </span>
          );
        }
        if (part.startsWith("    ") && !part.includes("\x1b")) {
          return (
            <span className="trace-code" key={i}>
              {part}
            </span>
          );
        }
        return part;
      })}
    </>
  );
}

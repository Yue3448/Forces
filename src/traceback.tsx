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
  return (
    <>
      {text.split(/(\n)/).map((part, i) => {
        const match =
          /^ {2}File "(?:\/tmp\/)?main\.py", line ([1-9]\d{0,6})(?:, in .*)?$/.exec(
            part,
          );
        if (
          !match ||
          part.includes("\x1b") ||
          Number(match[1]) > lines ||
          links >= 50
        )
          return part;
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
      })}
    </>
  );
}

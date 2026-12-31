import { Component, memo, type ReactNode } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { visit } from "unist-util-visit";
import type { Root, PhrasingContent } from "mdast";
import { Formula, Example } from "./reader";
import { useInterfaceText } from "./i18n";

// Recognize only exact attribute-free pairs in phrasing content. All other HTML
// stays disabled in react-markdown, including user edits to imported Markdown.
function superscriptsAndSubscripts() {
  return (tree: Root) => {
    visit(tree, (n) => {
      if (
        n.type !== "paragraph" &&
        n.type !== "heading" &&
        n.type !== "emphasis" &&
        n.type !== "strong" &&
        n.type !== "tableCell"
      )
        return;
      const out: PhrasingContent[] = [];
      let open: { tag: string; children: PhrasingContent[] } | undefined;
      for (const child of n.children) {
        if (
          !open &&
          child.type === "html" &&
          /^<(sup|sub)>$/.test(child.value)
        ) {
          open = { tag: child.value.slice(1, -1), children: [] };
        } else if (
          open &&
          child.type === "html" &&
          child.value === "</" + open.tag + ">"
        ) {
          out.push({
            type: "emphasis",
            children: open.children,
            data: { hName: open.tag },
          });
          open = undefined;
        } else (open?.children ?? out).push(child);
      }
      if (open)
        out.push(
          { type: "text", value: "<" + open.tag + ">" },
          ...open.children,
        );
      n.children = out;
    });
  };
}

// Keep the source editor reachable if a deeply nested document exceeds the parser stack.
class PreviewBoundary extends Component<{
  source: string;
  message: string;
  children: ReactNode;
}> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <>
        <p role="status">{this.props.message}</p>
        <pre>{this.props.source}</pre>
      </>
    ) : (
      this.props.children
    );
  }
}

export const StatementMarkdown = memo(function StatementMarkdown({
  source,
}: {
  source: string;
}) {
  const tr = useInterfaceText();
  return (
    <div className="reading markdown-reading">
      <PreviewBoundary
        key={source}
        source={source}
        message={tr(
          "Formatting was incomplete. Review the source before saving.",
        )}
      >
        <Markdown
          remarkPlugins={[remarkGfm, remarkMath, superscriptsAndSubscripts]}
          skipHtml
          components={{
            a: ({ children }) => <>{children}</>,
            img: ({ alt }) => <>{alt}</>,
            input: () => null,
            pre: ({ node, children }) => {
              const code = node?.children[0];
              if (code?.type === "element" && code.tagName === "code") {
                const classes = code.properties.className;
                const content = code.children[0];
                if (Array.isArray(classes) && content?.type === "text") {
                  if (classes.includes("math-display"))
                    return <Formula tex={content.value} display />;
                  for (const [kind, label] of [
                    ["sample-input", "Sample input"],
                    ["sample-output", "Sample expected output"],
                  ]) {
                    if (classes.includes("language-" + kind))
                      return (
                        <Example
                          label={tr(label)}
                          text={content.value.replace(/\n$/, "")}
                        />
                      );
                  }
                }
              }
              return <pre>{children}</pre>;
            },
            code: ({ className, children }) =>
              className?.split(" ").includes("math-inline") ? (
                <Formula tex={String(children)} />
              ) : (
                <code>{children}</code>
              ),
          }}
        >
          {source}
        </Markdown>
      </PreviewBoundary>
    </div>
  );
});

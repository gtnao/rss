import { Typography } from "@mantine/core";
import { useMemo, useSyncExternalStore } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import rehypeRaw from "rehype-raw";
import rehypeSanitize from "rehype-sanitize";
import remarkGfm from "remark-gfm";
import { HighlightedCode } from "@/components/highlighted-code";
import { RemoteImage } from "@/components/remote-image";
import classes from "./markdown.module.css";

type Props = {
  children: string;
  codeCopyLabels: { copy: string; copied: string };
};

type WrittenNode = {
  type: string;
  value?: string;
  properties?: { className?: unknown };
  children?: WrittenNode[];
};

const plugins = [remarkGfm];
// Markdown made from a web page keeps as HTML what Markdown has no form for:
// a line break in a table cell, superscript, a part that folds. That is
// shown as written, after everything that could run script or load a page is
// taken out.
const htmlPlugins = [rehypeRaw, rehypeSanitize];

// Formatted in the browser only: parsing a long text takes more processor
// time than the server is given for a request.
export function Markdown({ children, codeCopyLabels }: Props) {
  const inBrowser = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const components = useMemo(
    () => componentsWith(codeCopyLabels),
    [codeCopyLabels],
  );
  if (!inBrowser) {
    return null;
  }
  return (
    <Typography className={classes.prose}>
      <ReactMarkdown
        remarkPlugins={plugins}
        rehypePlugins={htmlPlugins}
        components={components}
      >
        {children}
      </ReactMarkdown>
    </Typography>
  );
}

// Text written by someone else: react-markdown drops addresses that would
// run script.
function componentsWith(codeCopyLabels: Props["codeCopyLabels"]): Components {
  return {
    // A link to elsewhere opens beside the page; one within the site, which
    // starts with a single slash, stays in it.
    a: ({ node: _, ...props }) =>
      /^\/(?!\/)/.test(props.href ?? "") ? (
        <a {...props} />
      ) : (
        <a {...props} target="_blank" rel="noopener noreferrer" />
      ),
    img: ({ src, alt }) =>
      typeof src === "string" ? (
        <RemoteImage src={src} alt={alt ?? ""} />
      ) : null,
    pre: ({ node, children }) => {
      const block = node?.children[0] as WrittenNode | undefined;
      // The tree ends every code block with a line break the writer did not
      // write.
      const code = (block == null ? "" : writtenText(block)).replace(/\n$/, "");
      return code === "" ? (
        <pre>{children}</pre>
      ) : (
        <div className={classes.code}>
          <HighlightedCode
            code={code}
            language={languageOf(block)}
            labels={codeCopyLabels}
          />
        </div>
      );
    },
  };
}

function writtenText(node: WrittenNode): string {
  return node.type === "text"
    ? (node.value ?? "")
    : (node.children ?? []).map(writtenText).join("");
}

// A fenced block's language reaches the tree as a language-* class.
function languageOf(node: WrittenNode | undefined): string | null {
  const names = node?.properties?.className;
  if (!Array.isArray(names)) {
    return null;
  }
  for (const name of names) {
    if (typeof name === "string" && name.startsWith("language-")) {
      return name.slice("language-".length);
    }
  }
  return null;
}

function subscribe() {
  return () => {};
}

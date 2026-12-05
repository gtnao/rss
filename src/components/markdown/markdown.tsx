import { Typography } from "@mantine/core";
import { useSyncExternalStore } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

type Props = { children: string };

// Text written by someone else: raw HTML in it is shown as text, and
// react-markdown drops addresses that would run script.
const components: Components = {
  a: ({ node: _, ...props }) => (
    <a {...props} target="_blank" rel="noopener noreferrer" />
  ),
  img: ({ node: _, alt, ...props }) => (
    <img
      {...props}
      alt={alt ?? ""}
      loading="lazy"
      referrerPolicy="no-referrer"
      style={{ maxWidth: "100%", height: "auto" }}
    />
  ),
};

const plugins = [remarkGfm];

// Formatted in the browser only: parsing a long text takes more processor
// time than the server is given for a request.
export function Markdown({ children }: Props) {
  const inBrowser = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  if (!inBrowser) {
    return null;
  }
  return (
    <Typography style={{ overflowWrap: "anywhere" }}>
      <ReactMarkdown remarkPlugins={plugins} components={components}>
        {children}
      </ReactMarkdown>
    </Typography>
  );
}

function subscribe() {
  return () => {};
}

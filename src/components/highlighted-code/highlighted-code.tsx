import {
  CodeHighlight,
  CodeHighlightAdapterProvider,
  createHighlightJsAdapter,
} from "@mantine/code-highlight";
// The languages most code is written in, not every one highlight.js knows.
import hljs from "highlight.js/lib/common";
// Mantine styles the block and leaves the colors of the code to a
// highlight.js theme.
import "highlight.js/styles/github.css";

type Props = {
  code: string;
  // As a Markdown code block names it. Null when it names none.
  language: string | null;
  labels: { copy: string; copied: string };
};

export function HighlightedCode({ code, language, labels }: Props) {
  return (
    <CodeHighlightAdapterProvider adapter={adapter}>
      <CodeHighlight
        code={code}
        language={shownLanguage(code, language)}
        radius="sm"
        copyLabel={labels.copy}
        copiedLabel={labels.copied}
        // The theme gives the code a background of its own, inside the one the
        // block already has.
        styles={{ code: { background: "transparent" } }}
      />
    </CodeHighlightAdapterProvider>
  );
}

// A block that names no language is guessed at, unless it is long: guessing
// tries every language on the code.
function shownLanguage(code: string, language: string | null): string {
  if (language != null) {
    return hljs.getLanguage(language) == null ? "plaintext" : language;
  }
  if (code.length > maxGuessedLength) {
    return "plaintext";
  }
  return hljs.highlightAuto(code).language ?? "plaintext";
}

const maxGuessedLength = 5_000;

const adapter = createHighlightJsAdapter(hljs);

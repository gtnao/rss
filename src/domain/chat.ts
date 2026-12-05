export const chatTitleLength = { max: 80 };
export const chatMessageLength = { max: 8_000 };

// How much of the article a conversation is about the assistant is given.
export const chatArticleLength = { max: 60_000 };
// How much of an article it looks up: less, since what it looks up is kept
// with its reply, and it may look up several.
export const chatLookupLength = { max: 30_000 };

// A conversation is listed by how it began.
export function chatTitle(firstMessage: string): string {
  return firstMessage.replace(/\s+/g, " ").trim().slice(0, chatTitleLength.max);
}

type PromptInput = {
  // As in BCP 47: ja, en.
  language: string;
  now: Date;
  // The article the conversation is about, if it is about one.
  article: {
    id: string;
    title: string;
    url: string;
    content: string | null;
  } | null;
};

// What the assistant is told before the conversation.
export function chatSystemPrompt(input: PromptInput): string {
  const language =
    new Intl.DisplayNames(["en"], { type: "language" }).of(input.language) ??
    input.language;
  const lines = [
    "You are the assistant built into a personal RSS reader, talking with its one reader.",
    `Answer in ${language}, unless the reader writes in another language.`,
    `Today is ${input.now.toISOString().slice(0, 10)}.`,
    "",
    "The articles the reader's feeds have brought are reached with tools. searchArticles finds articles by words in their titles and excerpts, newest first, and without words lists the latest. getArticle reads one article in full.",
    "Use them whenever a question is about what the feeds carry, and read an article before saying what it says. Titles are in Japanese or English: try other words, and the other language, before concluding that nothing matches.",
    "When you mention an article from the reader, link it as [its title](/articles/<its id>).",
    "web_search searches the web. Use it for what the reader's articles and your own knowledge do not cover: recent events, current trends, facts to check. Link the pages you draw on.",
    "Say only what the articles and your own knowledge support, and say which of the two a claim rests on when it matters.",
  ];
  if (input.article != null) {
    const { id, title, url, content } = input.article;
    lines.push(
      "",
      "This conversation is about the article below, which the reader has open. Questions are about it unless they say otherwise.",
      ...(content == null
        ? []
        : [
            "It is given here in full: answer from it directly. Do not search for it or read it with the tools, which would only give the same text again. Use the tools for other articles.",
          ]),
      `Link it as [its title](/articles/${id}).`,
      "",
      "<article>",
      `Title: ${title}`,
      `URL: ${url}`,
      "",
      content == null
        ? "(Its content could not be fetched.)"
        : content.slice(0, chatArticleLength.max),
      "</article>",
    );
  }
  return lines.join("\n");
}

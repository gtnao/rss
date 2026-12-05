import {
  ActionIcon,
  Alert,
  Button,
  EmptyState,
  Group,
  Loader,
  Text,
  Title,
  Tooltip,
} from "@mantine/core";
import {
  IconAlertCircle,
  IconArrowLeft,
  IconExternalLink,
  IconFileOff,
  IconSparkles,
} from "@tabler/icons-react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  data,
  Link,
  redirect,
  useFetcher,
  useNavigate,
  useSearchParams,
} from "react-router";
import { useFormatter, useTranslations } from "use-intl";
import { FeedAvatar } from "@/app/_components/feed-avatar";
import {
  type ActionFailure,
  actionFailure,
} from "@/app/_helpers/action-result";
import { pageTitle } from "@/app/_helpers/page-title";
import { articleChatParam, routes } from "@/app/_helpers/routes";
import { useAppHotkeys } from "@/app/_helpers/use-app-hotkeys";
import { useRefreshWhile } from "@/app/_helpers/use-refresh-while";
import { useScrolledPast } from "@/app/_helpers/use-scrolled-past";
import { Markdown } from "@/components/markdown";
import { PageContainer } from "@/components/page-container";
import { RemoteImage } from "@/components/remote-image";
import { StickyBar } from "@/components/sticky-bar";
import { getAiProviders } from "@/di/ai-providers";
import { getArticleContentStore } from "@/di/article-content-store";
import { getArticleFetchQueue } from "@/di/article-fetch-queue";
import { getSummarizer } from "@/di/summarizer";
import { getTranslator, hasTranslationService } from "@/di/translator";
import { storedMessage } from "@/domain/chat-history";
import { isWrittenIn } from "@/domain/language";
import { summaryLanguageOf, translationLanguageOf } from "@/domain/settings";
import { getTranslations } from "@/i18n/translate";
import { getPrisma } from "@/prisma/client";
import { findArticle, listStoryArticles } from "@/queries/article";
import { findChat, listChats } from "@/queries/chat";
import { listArticleHighlights } from "@/queries/highlight";
import { readSettings } from "@/queries/setting";
import { clipArticle } from "@/usecases/article/clip";
import { markArticle } from "@/usecases/article/mark";
import { openArticle } from "@/usecases/article/open";
import { markArticlesRead } from "@/usecases/article/read";
import { summarizeArticle } from "@/usecases/article/summarize";
import { translateArticle } from "@/usecases/article/translate";
import { unclipArticle } from "@/usecases/article/unclip";
import { ArticleActions } from "./_components/article-actions";
import { ChatPanel } from "./_components/chat-panel";
import { HighlightArea } from "./_components/highlights";
import { RedoButton } from "./_components/redo-button";
import { SameStory } from "./_components/same-story";
import { actionSchema } from "./_helpers/action-schema";
import { useMark, useRead } from "./_helpers/use-marks";
import type { Route } from "./+types/page";
import classes from "./page.module.css";

// How long after an article is found its content is still expected.
const fetchWindowMs = 60_000;

// Read without the app's own header on a narrow screen: the bar leads back.
export const handle = { immersive: true };

export function meta({ loaderData }: Route.MetaArgs) {
  return loaderData == null
    ? []
    : [{ title: pageTitle(loaderData.article.title) }];
}

export async function loader({ params, request }: Route.LoaderArgs) {
  const article = await findArticle(getPrisma(), { id: params.articleId });
  if (article == null) {
    throw data(null, { status: 404 });
  }
  const store = getArticleContentStore();
  const openChatId = new URL(request.url).searchParams.get(articleChatParam);
  const [
    content,
    translatedContent,
    chats,
    openChat,
    settings,
    sameStory,
    highlights,
  ] = await Promise.all([
    store.get({ articleId: article.id }),
    article.translation == null
      ? null
      : store.getTranslation({ articleId: article.id }),
    listChats(getPrisma(), { articleId: article.id }),
    openChatId == null ? null : findChat(getPrisma(), { id: openChatId }),
    readSettings(getPrisma()),
    article.storyId == null
      ? []
      : listStoryArticles(getPrisma(), {
          storyId: article.storyId,
          exceptArticleId: article.id,
        }),
    listArticleHighlights(getPrisma(), { articleId: article.id }),
  ]);
  return {
    // The passages marked: one with no passage is a comment on the whole,
    // which the page of highlights shows.
    highlights: highlights.filter((highlight) => highlight.text !== ""),
    // The articles of other feeds that tell the same story.
    sameStory,
    article: {
      id: article.id,
      url: article.url,
      title: article.title,
      imageUrl: article.imageUrl,
      publishedAt: article.publishedAt,
      feed: article.entries[0]?.feed ?? null,
      favorite: article.favorite != null,
      readLater: article.readLater != null,
      read: article.read != null,
      clipped: article.clip != null,
      embed: article.embed,
    },
    content,
    translation:
      article.translation == null || translatedContent == null
        ? null
        : { title: article.translation.title, content: translatedContent },
    summary: article.summary?.text ?? null,
    chats: chats.map((chat) => ({ id: chat.id, title: chat.title })),
    // An article already in the reader's language is not offered a
    // translation.
    ownLanguage:
      content != null && isWrittenIn(content, translationLanguageOf(settings)),
    // The conversation open beside the article: one about this article.
    openChat:
      openChat?.article?.id === article.id
        ? {
            id: openChat.id,
            title: openChat.title,
            messages: openChat.messages.map(storedMessage),
          }
        : null,
    awaitingContent:
      content == null &&
      Date.now() - article.createdAt.getTime() < fetchWindowMs,
  };
}

export async function action({ params, request }: Route.ActionArgs) {
  const translate = getTranslations();
  const parsed = actionSchema.safeParse(
    Object.fromEntries(await request.formData()),
  );
  if (!parsed.success) {
    return actionFailure(translate("validation.invalid"));
  }
  const articleId = params.articleId;
  const input = parsed.data;
  if (input.intent === "mark") {
    const result = await markArticle({
      input: { articleId, mark: input.mark, marked: input.marked },
    });
    if (!result.ok) {
      throw data(null, { status: 404 });
    }
    return { ok: true as const };
  }
  if (input.intent === "open" || input.intent === "read") {
    if (input.intent === "open") {
      const result = await openArticle({ input: { articleId } });
      if (!result.ok) {
        throw data(null, { status: 404 });
      }
    } else {
      await markArticlesRead({
        input: { articleIds: [articleId], read: input.read },
      });
    }
    return { ok: true as const };
  }
  const articleContentStore = getArticleContentStore();
  if (input.intent === "clip") {
    if (input.clipped) {
      const article = await findArticle(getPrisma(), { id: articleId });
      if (article == null) {
        throw data(null, { status: 404 });
      }
      await clipArticle({
        deps: { articleFetchQueue: getArticleFetchQueue() },
        input: { url: article.url },
      });
      return { ok: true as const };
    }
    const { kept } = await unclipArticle({
      deps: { articleContentStore },
      input: { articleId },
    });
    // An article that was only a clip is gone with it.
    return kept ? { ok: true as const } : redirect(routes.clips.list);
  }
  const settings = await readSettings(getPrisma());
  const result =
    input.intent === "translate"
      ? await translateArticle({
          deps: {
            articleContentStore,
            translator: getTranslator(),
            aiProviders: getAiProviders(),
            translationService: hasTranslationService(),
          },
          input: {
            articleId,
            language: translationLanguageOf(settings),
            automatic: false,
            settings,
          },
        })
      : await summarizeArticle({
          deps: {
            articleContentStore,
            summarizer: getSummarizer(),
            aiProviders: getAiProviders(),
          },
          input: {
            articleId,
            language: summaryLanguageOf(settings),
            automatic: false,
            settings,
          },
        });
  if (result.ok) {
    return { ok: true as const };
  }
  switch (result.failure.kind) {
    case "notFound":
      throw data(null, { status: 404 });
    case "noContent":
      return actionFailure(translate("errors.articleNoContent"));
    case "unavailable":
      return actionFailure(
        translate(
          input.intent === "translate"
            ? "errors.translationUnavailable"
            : "errors.summaryUnavailable",
        ),
      );
  }
}

type ActionData = { ok: true } | ActionFailure;

export default function ArticlePage({ loaderData }: Route.ComponentProps) {
  const translate = useTranslations();
  const format = useFormatter();
  const navigate = useNavigate();
  const { article, content, translation, summary, awaitingContent } =
    loaderData;
  useRefreshWhile(awaitingContent);
  const read = useRead(article);
  const favorite = useMark(article.id, "favorite", article.favorite);
  const readLater = useMark(article.id, "readLater", article.readLater);
  const clipping = useFetcher();
  const pendingClip = clipping.formData?.get("clipped");
  const clip = {
    on: pendingClip == null ? article.clipped : pendingClip === "true",
    set: (on: boolean) =>
      void clipping.submit(
        { intent: "clip", clipped: String(on) },
        { method: "post" },
      ),
  };
  const chatting = useFetcher<{ ok: boolean; chatId?: string }>();
  // The conversation beside the article is named in the address: it is
  // still there after a reload.
  const [, setSearchParams] = useSearchParams();
  const showChat = useCallback(
    (chatId: string | null) =>
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          if (chatId == null) {
            next.delete(articleChatParam);
          } else {
            next.set(articleChatParam, chatId);
          }
          return next;
        },
        // The article stays where it is being read, and going back still
        // leaves it: opening and closing are not steps to go back through.
        { preventScrollReset: true, replace: true },
      ),
    [setSearchParams],
  );
  // A conversation just started is shown, once: what started it stays known
  // after it is closed, and is not to open it again.
  const createdChatId = chatting.data?.chatId;
  const shownCreatedChatId = useRef<string>(undefined);
  useEffect(() => {
    if (createdChatId != null && shownCreatedChatId.current !== createdChatId) {
      shownCreatedChatId.current = createdChatId;
      showChat(createdChatId);
    }
  }, [createdChatId, showChat]);
  const openChat = loaderData.openChat;
  const translating = useFetcher<ActionData>();
  const summarizing = useFetcher<ActionData>();
  // Once there is a translation it is what is read, until the original is
  // asked for.
  const [originalShown, setOriginalShown] = useState(false);
  const [summaryHidden, setSummaryHidden] = useState(false);
  const translated = translation != null && !originalShown;
  const shownTitle = translated ? translation.title : article.title;
  const failure = [translating.data, summarizing.data].find(
    (result) => result != null && !result.ok,
  );
  const codeCopyLabels = {
    copy: translate("actions.copy"),
    copied: translate("actions.copied"),
  };
  const back = () =>
    // Back to the list as it was scrolled, where there is one to go back
    // to.
    window.history.state?.idx > 0
      ? navigate(-1)
      : navigate(routes.articles.list);
  useAppHotkeys([
    ["m", () => read.set(!read.on)],
    ["s", () => favorite.set(!favorite.on)],
    ["l", () => readLater.set(!readLater.on)],
    ["v", () => window.open(article.url, "_blank", "noopener,noreferrer")],
    ["u", back],
  ]);
  const [title, titlePast] = useScrolledPast<HTMLHeadingElement>();
  const original = translate("pages.articles.detail.openOriginal");
  return (
    <div className={classes.split}>
      <article className={classes.reading}>
        <StickyBar>
          <Tooltip label={translate("navigation.back")}>
            <ActionIcon
              variant="subtle"
              color="gray"
              size="lg"
              aria-label={translate("navigation.back")}
              onClick={back}
            >
              <IconArrowLeft size={18} />
            </ActionIcon>
          </Tooltip>
          <Text
            fw={650}
            size="sm"
            truncate
            className={classes.barTitle}
            data-shown={titlePast || undefined}
            aria-hidden
          >
            {shownTitle}
          </Text>
          <ArticleActions
            url={article.url}
            read={read}
            favorite={favorite}
            readLater={readLater}
            clip={clip}
            // Unclipped, an article no feed lists is removed.
            onlyClip={article.feed == null}
            hasContent={content != null}
            chats={loaderData.chats}
            onOpenChat={showChat}
            onNewChat={() =>
              void chatting.submit(
                { intent: "create", articleId: article.id, stay: "true" },
                { method: "post", action: routes.chats.list },
              )
            }
            translation={{
              offered: translation != null || !loaderData.ownLanguage,
              shown: translation == null ? null : translated,
              pending: translating.state !== "idle",
              request: () =>
                void translating.submit(
                  { intent: "translate" },
                  { method: "post" },
                ),
              show: (shown) => setOriginalShown(!shown),
            }}
            summary={{
              shown: summary == null ? null : !summaryHidden,
              pending: summarizing.state !== "idle",
              request: () =>
                void summarizing.submit(
                  { intent: "summarize" },
                  { method: "post" },
                ),
              show: (shown) => setSummaryHidden(!shown),
            }}
          />
        </StickyBar>

        {article.imageUrl != null && article.embed == null && (
          <div className={classes.hero}>
            <div className={classes.backdrop} aria-hidden>
              <RemoteImage src={article.imageUrl} eager />
            </div>
            <RemoteImage
              src={article.imageUrl}
              className={classes.cover}
              eager
            />
          </div>
        )}

        <div
          className={classes.body}
          // Room is made in the margin for the comments on its passages.
          data-commented={loaderData.highlights.length > 0 || undefined}
        >
          <PageContainer width="reading">
            <header className={classes.header}>
              <Title order={1} className={classes.title} ref={title}>
                {shownTitle}
              </Title>
              <Group gap="sm" mt="md" wrap="nowrap">
                {article.feed != null && (
                  <Link
                    to={routes.feeds.detail(article.feed.id)}
                    className={classes.feed}
                  >
                    <FeedAvatar feed={article.feed} size="xs" />
                    <Text size="sm" fw={650} truncate>
                      {article.feed.title}
                    </Text>
                  </Link>
                )}
                {article.publishedAt != null && (
                  <Text
                    size="sm"
                    c="dimmed"
                    component="time"
                    dateTime={article.publishedAt.toISOString()}
                    style={{ flex: "none" }}
                  >
                    {format.dateTime(article.publishedAt, {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </Text>
                )}
              </Group>
              {translated && (
                <Text size="xs" c="dimmed" mt="xs">
                  {translate("pages.articles.detail.translated")}
                  <RedoButton
                    label={translate("pages.articles.detail.retranslate")}
                    pending={translating.state !== "idle"}
                    onClick={() =>
                      void translating.submit(
                        { intent: "translate" },
                        { method: "post" },
                      )
                    }
                  />
                </Text>
              )}
            </header>

            {failure != null && !failure.ok && (
              <Alert
                color="red"
                variant="light"
                mb="lg"
                icon={<IconAlertCircle size={18} />}
              >
                {failure.failure.message}
              </Alert>
            )}

            {article.embed != null && (
              <div
                className={classes.embed}
                style={{ aspectRatio: article.embed.aspectRatio ?? 16 / 9 }}
              >
                <iframe
                  src={article.embed.url}
                  title={article.title}
                  loading="lazy"
                  allowFullScreen
                  referrerPolicy="no-referrer"
                  // Someone else's page: it runs its own script, and can open
                  // links beside this page, but cannot lead this page away.
                  sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
                />
              </div>
            )}

            {summary != null && !summaryHidden && (
              <section className={classes.summary}>
                <h2 className={classes.summaryTitle}>
                  <IconSparkles size={15} />
                  {translate("pages.articles.detail.summary")}
                  <RedoButton
                    label={translate("pages.articles.detail.resummarize")}
                    pending={summarizing.state !== "idle"}
                    onClick={() =>
                      void summarizing.submit(
                        { intent: "summarize" },
                        { method: "post" },
                      )
                    }
                  />
                </h2>
                <Markdown codeCopyLabels={codeCopyLabels}>{summary}</Markdown>
              </section>
            )}

            <SameStory articles={loaderData.sameStory} />

            {content != null ? (
              <HighlightArea
                articleId={article.id}
                highlights={loaderData.highlights}
              >
                <Markdown codeCopyLabels={codeCopyLabels}>
                  {translated ? translation.content : content}
                </Markdown>
              </HighlightArea>
            ) : awaitingContent ? (
              <EmptyState
                mt="xl"
                icon={<Loader size="sm" />}
                title={translate("pages.articles.detail.fetching")}
                description={translate(
                  "pages.articles.detail.fetchingDescription",
                )}
              />
            ) : (
              <EmptyState
                mt="xl"
                icon={<IconFileOff size={28} />}
                title={translate("pages.articles.detail.noContent")}
                description={translate(
                  "pages.articles.detail.noContentDescription",
                )}
              >
                <EmptyState.Actions>
                  <Button
                    component="a"
                    href={article.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    rightSection={<IconExternalLink size={16} />}
                  >
                    {original}
                  </Button>
                </EmptyState.Actions>
              </EmptyState>
            )}
          </PageContainer>
        </div>
      </article>
      {openChat != null && (
        <ChatPanel chat={openChat} onClose={() => showChat(null)} />
      )}
    </div>
  );
}

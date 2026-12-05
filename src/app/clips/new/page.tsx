import { redirect } from "react-router";
import { useTranslations } from "use-intl";
import { actionFailure } from "@/app/_helpers/action-result";
import { pageTitle } from "@/app/_helpers/page-title";
import { routes } from "@/app/_helpers/routes";
import { PageContainer } from "@/components/page-container";
import { PageHeader } from "@/components/page-header";
import { getArticleFetchQueue } from "@/di/article-fetch-queue";
import { articleUrlLength, sharedArticleUrl } from "@/domain/article";
import { getTranslations } from "@/i18n/translate";
import { clipArticle } from "@/usecases/article/clip";
import { NewClipForm } from "./_components/new-clip-form";
import { createClipFormSchema } from "./_helpers/form-schema";
import type { Route } from "./+types/page";

export function meta() {
  return [{ title: pageTitle(getTranslations()("pages.clips.new.title")) }];
}

// The address to clip can be handed over in the page's own: that is how the
// bookmarklet passes the page it was used on, and how a phone passes what
// was shared to the installed app. It is only filled in. Clipping takes the
// reader sending the form.
export function loader({ request }: Route.LoaderArgs) {
  const given = new URL(request.url).searchParams;
  const url = sharedArticleUrl({
    url: given.get("url"),
    text: given.get("text"),
    title: given.get("title"),
  });
  return { url: (url ?? "").slice(0, articleUrlLength.max) };
}

export async function action({ request }: Route.ActionArgs) {
  const translate = getTranslations();
  // Checked again here: the action can be called without the form.
  const parsed = createClipFormSchema({
    required: translate("validation.required"),
    invalidUrl: translate("validation.invalidUrl"),
    maxLength: translate("validation.maxLength", articleUrlLength),
  }).safeParse(Object.fromEntries(await request.formData()));
  if (!parsed.success) {
    return actionFailure(translate("validation.invalid"));
  }
  const result = await clipArticle({
    deps: { articleFetchQueue: getArticleFetchQueue() },
    input: parsed.data,
  });
  if (!result.ok) {
    return actionFailure(translate("validation.invalidUrl"));
  }
  return redirect(routes.articles.detail(result.articleId));
}

export default function NewClipPage({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  const translate = useTranslations();
  return (
    <PageContainer width="form">
      <PageHeader
        title={translate("pages.clips.new.title")}
        description={translate("pages.clips.new.description")}
      />
      <NewClipForm url={loaderData.url} error={actionData?.failure.message} />
    </PageContainer>
  );
}

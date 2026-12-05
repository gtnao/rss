import { redirect } from "react-router";
import { useTranslations } from "use-intl";
import { actionFailure } from "@/app/_helpers/action-result";
import { pageTitle } from "@/app/_helpers/page-title";
import { routes } from "@/app/_helpers/routes";
import { PageContainer } from "@/components/page-container";
import { PageHeader } from "@/components/page-header";
import { getFeedFetchQueue } from "@/di/feed-fetch-queue";
import { getFeedSource } from "@/di/feed-source";
import { getSiteIconSource } from "@/di/site-icon-source";
import { feedUrlLength } from "@/domain/feed";
import { getTranslations } from "@/i18n/translate";
import { registerFeed } from "@/usecases/feed/register";
import { NewFeedForm } from "./_components/new-feed-form";
import { PageLinkChoice } from "./_components/page-link-choice";
import { createFeedFormSchema } from "./_helpers/form-schema";
import type { Route } from "./+types/page";

export function meta() {
  return [{ title: pageTitle(getTranslations()("pages.feeds.new.title")) }];
}

export async function action({ request }: Route.ActionArgs) {
  const translate = getTranslations();
  // Checked again here: the action can be called without the form.
  const parsed = createFeedFormSchema({
    required: translate("validation.required"),
    invalidUrl: translate("validation.invalidUrl"),
    maxLength: translate("validation.maxLength", feedUrlLength),
  }).safeParse(Object.fromEntries(await request.formData()));
  if (!parsed.success) {
    return actionFailure(translate("validation.invalid"));
  }
  const result = await registerFeed({
    deps: {
      feedSource: getFeedSource(),
      siteIconSource: getSiteIconSource(),
      feedFetchQueue: getFeedFetchQueue(),
    },
    input: {
      url: parsed.data.url,
      linkPattern: parsed.data.linkPattern ?? null,
    },
  });
  if (result.ok) {
    return redirect(routes.feeds.detail(result.feedId));
  }
  switch (result.failure.kind) {
    case "invalidUrl":
      return actionFailure(translate("validation.invalidUrl"));
    case "alreadyRegistered":
      return actionFailure(translate("errors.feedAlreadyRegistered"));
    case "unreachable":
      return actionFailure(translate("errors.feedUnreachable"));
    case "notFeed":
      return actionFailure(translate("errors.feedNotFeed"));
    case "choosePage":
      // Not a failure to show: the reader is asked which list to follow.
      return {
        ok: false as const,
        choice: { url: parsed.data.url, groups: result.failure.groups },
      };
  }
}

export default function NewFeedPage({ actionData }: Route.ComponentProps) {
  const translate = useTranslations();
  return (
    <PageContainer width="form">
      <PageHeader
        title={translate("pages.feeds.new.title")}
        description={translate("pages.feeds.new.description")}
      />
      <NewFeedForm
        error={
          actionData != null && "failure" in actionData
            ? actionData.failure.message
            : undefined
        }
      />
      {actionData != null && "choice" in actionData && (
        <PageLinkChoice
          // Another address asked for starts the choice over.
          key={actionData.choice.url}
          url={actionData.choice.url}
          groups={actionData.choice.groups}
        />
      )}
    </PageContainer>
  );
}

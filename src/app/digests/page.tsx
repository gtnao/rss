import { Accordion, Alert, Button, EmptyState, Text } from "@mantine/core";
import { IconAlertCircle, IconNews, IconRefresh } from "@tabler/icons-react";
import { useFetcher } from "react-router";
import { useFormatter, useTranslations } from "use-intl";
import { pageTitle } from "@/app/_helpers/page-title";
import { Markdown } from "@/components/markdown";
import { PageContainer } from "@/components/page-container";
import { PageHeader } from "@/components/page-header";
import { getAiProviders } from "@/di/ai-providers";
import { getSummarizer } from "@/di/summarizer";
import { summaryLanguageOf } from "@/domain/settings";
import { getTranslations } from "@/i18n/translate";
import { getPrisma } from "@/prisma/client";
import { listDigests } from "@/queries/digest";
import { readSettings } from "@/queries/setting";
import { writeDigest } from "@/usecases/digest/write";
import type { Route } from "./+types/page";

// As many days back as digests are shown.
const shownDigests = 14;

export function meta() {
  return [{ title: pageTitle(getTranslations()("pages.digests.title")) }];
}

export async function loader() {
  const db = getPrisma();
  const [digests, settings] = await Promise.all([
    listDigests(db, { limit: shownDigests }),
    readSettings(db),
  ]);
  return {
    digests,
    scheduled: settings.digestEnabled ? settings.digestHour : null,
  };
}

// Writes today's digest now, over the one there is.
export async function action() {
  const settings = await readSettings(getPrisma());
  const result = await writeDigest({
    deps: { summarizer: getSummarizer(), aiProviders: getAiProviders() },
    input: {
      now: new Date(),
      timeZone: settings.timeZone,
      language: summaryLanguageOf(settings),
      force: true,
      settings,
    },
  });
  return result.ok
    ? { ok: true as const }
    : { ok: false as const, failure: result.failure.kind };
}

// What the feeds brought, day by day, told in brief.
export default function DigestsPage({ loaderData }: Route.ComponentProps) {
  const translate = useTranslations("pages.digests");
  const translateAction = useTranslations("actions");
  const format = useFormatter();
  const writing = useFetcher<typeof action>();
  const [latest, ...older] = loaderData.digests;
  const failure =
    writing.state === "idle" && writing.data?.ok === false
      ? writing.data.failure
      : null;
  const dayLabel = (day: string) =>
    format.dateTime(new Date(`${day}T00:00:00Z`), {
      dateStyle: "full",
      timeZone: "UTC",
    });
  const codeCopyLabels = {
    copy: translateAction("copy"),
    copied: translateAction("copied"),
  };
  return (
    <PageContainer width="reading">
      <PageHeader
        title={translate("title")}
        description={
          loaderData.scheduled == null
            ? translate("descriptionManual")
            : translate("description", { hour: loaderData.scheduled })
        }
        actions={
          <Button
            variant="default"
            size="xs"
            leftSection={<IconRefresh size={15} />}
            loading={writing.state !== "idle"}
            onClick={() => void writing.submit({}, { method: "post" })}
          >
            {translate(latest == null ? "write" : "rewrite")}
          </Button>
        }
      />
      {failure != null && (
        <Alert
          color="red"
          variant="light"
          mb="lg"
          icon={<IconAlertCircle size={18} />}
        >
          {translate(
            failure === "noArticles"
              ? "failures.noArticles"
              : "failures.unavailable",
          )}
        </Alert>
      )}
      {latest == null ? (
        <EmptyState
          mt="xl"
          icon={<IconNews size={28} />}
          title={translate("empty")}
          description={translate("emptyDescription")}
        />
      ) : (
        <>
          <Text size="sm" c="dimmed" mb="sm">
            {dayLabel(latest.day)}
          </Text>
          <Markdown codeCopyLabels={codeCopyLabels}>{latest.text}</Markdown>
          {older.length > 0 && (
            <Accordion mt="xl" variant="separated" chevronPosition="left">
              {older.map((digest) => (
                <Accordion.Item key={digest.id} value={digest.id}>
                  <Accordion.Control>{dayLabel(digest.day)}</Accordion.Control>
                  <Accordion.Panel>
                    <Markdown codeCopyLabels={codeCopyLabels}>
                      {digest.text}
                    </Markdown>
                  </Accordion.Panel>
                </Accordion.Item>
              ))}
            </Accordion>
          )}
        </>
      )}
    </PageContainer>
  );
}

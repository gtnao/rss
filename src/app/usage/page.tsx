import "@mantine/charts/styles.css";
import { SegmentedControl, Stack } from "@mantine/core";
import { useSearchParams } from "react-router";
import { useTranslations } from "use-intl";
import { pageTitle } from "@/app/_helpers/page-title";
import { PageContainer } from "@/components/page-container";
import { PageHeader } from "@/components/page-header";
import { currentPlace, getTranslations } from "@/i18n/translate";
import { getPrisma } from "@/prisma/client";
import { readUsage } from "@/queries/usage";
import { UsageDashboard } from "./_components/usage-dashboard";
import type { Route } from "./+types/page";

// How many days back the page can look.
const periods = [7, 30, 90] as const;
const defaultPeriod = 30;
// Names, in the address, how many days are shown.
const periodParam = "days";

export function meta() {
  return [{ title: pageTitle(getTranslations()("pages.usage.title")) }];
}

export async function loader({ request }: Route.LoaderArgs) {
  const asked = Number(new URL(request.url).searchParams.get(periodParam));
  const days = periods.find((period) => period === asked) ?? defaultPeriod;
  return {
    days,
    usage: await readUsage(getPrisma(), {
      days,
      now: new Date(),
      timeZone: currentPlace().timeZone,
    }),
  };
}

export default function UsagePage({ loaderData }: Route.ComponentProps) {
  const translate = useTranslations("pages.usage");
  const [, setSearchParams] = useSearchParams();
  return (
    <PageContainer>
      <PageHeader
        title={translate("title")}
        description={translate("description")}
        actions={
          <SegmentedControl
            size="xs"
            aria-label={translate("period")}
            value={String(loaderData.days)}
            onChange={(value) =>
              setSearchParams(
                { [periodParam]: value },
                { replace: true, preventScrollReset: true },
              )
            }
            data={periods.map((period) => ({
              value: String(period),
              label: translate("days", { count: period }),
            }))}
          />
        }
      />
      <Stack gap="xl">
        <UsageDashboard usage={loaderData.usage} />
      </Stack>
    </PageContainer>
  );
}

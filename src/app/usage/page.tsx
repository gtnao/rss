import { lazy, Suspense } from "react";
import { modelPriceOf, tokenCost } from "@/domain/ai-price";
import { readSettings } from "@/queries/setting";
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
import type { Route } from "./+types/page";

// How many days back the page can look.
const periods = [7, 30, 90] as const;
const defaultPeriod = 30;
// Names, in the address, how many days are shown.
const periodParam = "days";

// Loaded when this page is shown: the charts are large, and every page
// would otherwise pay for them as an instance of the Worker starts.
const UsageDashboard = lazy(() =>
  import("./_components/usage-dashboard").then((module) => ({
    default: module.UsageDashboard,
  })),
);

export function meta() {
  return [{ title: pageTitle(getTranslations()("pages.usage.title")) }];
}

export async function loader({ request }: Route.LoaderArgs) {
  const asked = Number(new URL(request.url).searchParams.get(periodParam));
  const days = periods.find((period) => period === asked) ?? defaultPeriod;
  const db = getPrisma();
  const [usage, settings] = await Promise.all([
    readUsage(db, { days, now: new Date(), timeZone: currentPlace().timeZone }),
    readSettings(db),
  ]);
  return {
    days,
    usage: {
      ...usage,
      // With what each is estimated to have cost, in US dollars: null for a
      // model whose price is not known.
      byModel: usage.byModel.map((each) => {
        if (each.model === "") {
          return {
            ...each,
            cost: (each.characters * settings.translationPrice) / 1_000_000,
          };
        }
        const price = modelPriceOf(
          `${each.provider}:${each.model}`,
          settings.modelPrices,
        );
        return { ...each, cost: price == null ? null : tokenCost(price, each) };
      }),
    },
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
        <Suspense fallback={null}>
          <UsageDashboard usage={loaderData.usage} />
        </Suspense>
      </Stack>
    </PageContainer>
  );
}

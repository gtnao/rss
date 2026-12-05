import { BarChart } from "@mantine/charts";
import {
  EmptyState,
  Group,
  SegmentedControl,
  Stack,
  Table,
  Text,
  Title,
} from "@mantine/core";
import { IconChartBar } from "@tabler/icons-react";
import { type ReactNode, useState } from "react";
import { useFormatter, useTranslations } from "use-intl";
import { type UsagePurpose, usagePurposes } from "@/domain/usage";
import type { Usage } from "@/queries/usage";
import classes from "./usage-dashboard.module.css";

type Props = {
  usage: Omit<Usage, "byModel"> & {
    // With what each is estimated to have cost, in US dollars: null where
    // the model's price is not known.
    byModel: (Usage["byModel"][number] & { cost: number | null })[];
  };
};

// What the tokens of a day are told apart by.
const breakdowns = ["purpose", "model", "direction"] as const;
type Breakdown = (typeof breakdowns)[number];

// The colors of a chart's series, in the order they are given out. A series
// keeps its color whatever else is shown.
const seriesColors = [
  "var(--app-chart-1)",
  "var(--app-chart-2)",
  "var(--app-chart-3)",
  "var(--app-chart-4)",
  "var(--app-chart-5)",
];
// As many models as have a color of their own. The rest are shown together.
const namedModels = seriesColors.length - 1;

// The purposes with a color of their own in the chart. The rest, which ask
// for little, are shown together.
const namedPurposes: UsagePurpose[] = [
  "chat",
  "summary",
  "translation",
  "recommendation",
];

const tokensOf = (counts?: { inputTokens: number; outputTokens: number }) =>
  (counts?.inputTokens ?? 0) + (counts?.outputTokens ?? 0);

export function UsageDashboard({ usage }: Props) {
  const translate = useTranslations("pages.usage");
  const format = useFormatter();
  const [breakdown, setBreakdown] = useState<Breakdown>("purpose");
  const number = (value: number) => format.number(value);
  const compact = (value: number) =>
    format.number(value, { notation: "compact", maximumFractionDigits: 1 });
  const dayLabel = (day: string) =>
    format.dateTime(new Date(`${day}T00:00:00Z`), {
      month: "numeric",
      day: "numeric",
      timeZone: "UTC",
    });

  const translation = usage.byPurpose.find(
    (each) => each.purpose === "translation",
  );
  // In the order the purposes are always shown in.
  const purposes = usagePurposes.flatMap(
    (purpose) => usage.byPurpose.find((each) => each.purpose === purpose) ?? [],
  );
  // What was asked of models: a translation by the service names none.
  const modelsShown = usage.byModel.filter((each) => each.model !== "");
  const total = {
    requests: modelsShown.reduce((sum, each) => sum + each.requests, 0),
    inputTokens: modelsShown.reduce((sum, each) => sum + each.inputTokens, 0),
    outputTokens: modelsShown.reduce((sum, each) => sum + each.outputTokens, 0),
    cachedInputTokens: modelsShown.reduce(
      (sum, each) => sum + each.cachedInputTokens,
      0,
    ),
  };
  if (total.requests === 0 && translation == null) {
    return (
      <EmptyState
        mt="xl"
        icon={<IconChartBar size={28} />}
        title={translate("empty")}
        description={translate("emptyDescription")}
      />
    );
  }

  const purposeLabel = (purpose: string) =>
    translate(`purposes.${purpose as UsagePurpose}`);
  const named = modelsShown.slice(0, namedModels);
  const others = modelsShown.slice(namedModels);
  // The series of the chart of tokens, with how each reads a day's counts.
  const series: {
    name: string;
    label: string;
    of: (counts: Usage["days"][number]["counts"]) => number;
  }[] =
    breakdown === "purpose"
      ? [
          ...namedPurposes.map((purpose) => ({
            name: purpose,
            label: purposeLabel(purpose),
            of: (counts: Usage["days"][number]["counts"]) =>
              tokensOf(counts[`purpose:${purpose}`]),
          })),
          {
            name: "others",
            label: translate("otherPurposes"),
            of: (counts: Usage["days"][number]["counts"]) =>
              usagePurposes
                .filter((purpose) => !namedPurposes.includes(purpose))
                .reduce(
                  (sum, purpose) =>
                    sum + tokensOf(counts[`purpose:${purpose}`]),
                  0,
                ),
          },
        ]
      : breakdown === "model"
        ? [
            ...named.map((each) => ({
              name: `${each.provider}:${each.model}`,
              label: each.model,
              of: (counts: Usage["days"][number]["counts"]) =>
                tokensOf(counts[`model:${each.provider}:${each.model}`]),
            })),
            ...(others.length === 0
              ? []
              : [
                  {
                    name: "others",
                    label: translate("otherModels"),
                    of: (counts: Usage["days"][number]["counts"]) =>
                      others.reduce(
                        (sum, each) =>
                          sum +
                          tokensOf(
                            counts[`model:${each.provider}:${each.model}`],
                          ),
                        0,
                      ),
                  },
                ]),
          ]
        : (["inputTokens", "outputTokens"] as const).map((direction) => ({
            name: direction,
            label: translate(direction),
            of: (counts) =>
              usagePurposes.reduce(
                (sum, purpose) =>
                  sum + (counts[`purpose:${purpose}`]?.[direction] ?? 0),
                0,
              ),
          }));
  const tokenData = usage.days.map(({ day, counts }) => ({
    day: dayLabel(day),
    ...Object.fromEntries(series.map((each) => [each.name, each.of(counts)])),
  }));
  const translationData = usage.days.map(({ day, counts }) => ({
    day: dayLabel(day),
    characters: counts["purpose:translation"]?.characters ?? 0,
  }));

  const dollars = (value: number) =>
    format.number(value, {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: value < 10 ? 2 : 0,
    });
  const cost = usage.byModel.reduce((sum, each) => sum + (each.cost ?? 0), 0);
  const unpriced = usage.byModel.filter((each) => each.cost == null).length;

  return (
    <>
      <div className={classes.tiles}>
        <Tile
          label={translate("cost")}
          value={dollars(cost)}
          detail={
            unpriced === 0
              ? translate("costDetail")
              : translate("costDetailUnpriced", { count: unpriced })
          }
        />
        <Tile
          label={translate("tokens")}
          value={compact(total.inputTokens + total.outputTokens)}
          detail={translate("tokensDetail", {
            input: compact(total.inputTokens),
            output: compact(total.outputTokens),
            cached: compact(total.cachedInputTokens),
          })}
        />
        <Tile
          label={translate("requests")}
          value={number(total.requests)}
          detail={translate("requestsDetail")}
        />
        <Tile
          label={translate("translations")}
          value={number(translation?.requests ?? 0)}
          detail={translate("translationsDetail", {
            automatic: number(translation?.automatic ?? 0),
            characters: compact(translation?.characters ?? 0),
          })}
        />
      </div>

      <Panel
        title={translate("tokensByDay")}
        actions={
          <SegmentedControl
            size="xs"
            aria-label={translate("breakdown")}
            value={breakdown}
            onChange={(value) =>
              setBreakdown(
                breakdowns.find((each) => each === value) ?? "purpose",
              )
            }
            data={breakdowns.map((each) => ({
              value: each,
              label: translate(`breakdowns.${each}`),
            }))}
          />
        }
      >
        {total.requests === 0 ? (
          <Text size="sm" c="dimmed">
            {translate("noTokens")}
          </Text>
        ) : (
          <BarChart
            h={260}
            data={tokenData}
            dataKey="day"
            type="stacked"
            withLegend
            legendProps={{ verticalAlign: "bottom" }}
            maxBarWidth={24}
            gridAxis="x"
            strokeDasharray="0"
            tickLine="none"
            valueFormatter={compact}
            series={series.map((each, index) => ({
              name: each.name,
              label: each.label,
              color: seriesColors[index] ?? "var(--app-chart-5)",
            }))}
            // A gap in the page's own color tells the parts of a bar apart.
            barProps={{
              stroke: "var(--mantine-color-body)",
              strokeWidth: 2,
            }}
          />
        )}
      </Panel>

      <div className={classes.columns}>
        <Panel title={translate("byPurpose")}>
          <Table.ScrollContainer minWidth={420}>
            <Table verticalSpacing="xs">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>{translate("purpose")}</Table.Th>
                  <Table.Th ta="right">{translate("count")}</Table.Th>
                  <Table.Th ta="right">{translate("automatic")}</Table.Th>
                  <Table.Th ta="right">{translate("inputTokens")}</Table.Th>
                  <Table.Th ta="right">{translate("outputTokens")}</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {purposes.map((each) => (
                  <Table.Tr key={each.purpose}>
                    <Table.Td>{purposeLabel(each.purpose)}</Table.Td>
                    <Table.Td ta="right">{number(each.requests)}</Table.Td>
                    <Table.Td ta="right">{number(each.automatic)}</Table.Td>
                    <Table.Td ta="right">{number(each.inputTokens)}</Table.Td>
                    <Table.Td ta="right">{number(each.outputTokens)}</Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        </Panel>

        <Panel title={translate("byModel")}>
          <Table.ScrollContainer minWidth={480}>
            <Table verticalSpacing="xs">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>{translate("model")}</Table.Th>
                  <Table.Th ta="right">{translate("requests")}</Table.Th>
                  <Table.Th ta="right">{translate("inputTokens")}</Table.Th>
                  <Table.Th ta="right">{translate("outputTokens")}</Table.Th>
                  <Table.Th ta="right">{translate("cost")}</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {modelsShown.map((each) => (
                  <Table.Tr key={`${each.provider}:${each.model}`}>
                    <Table.Td>
                      {each.model}
                      <Text span size="xs" c="dimmed" ml={6}>
                        {each.provider}
                      </Text>
                    </Table.Td>
                    <Table.Td ta="right">{number(each.requests)}</Table.Td>
                    <Table.Td ta="right">{number(each.inputTokens)}</Table.Td>
                    <Table.Td ta="right">{number(each.outputTokens)}</Table.Td>
                    <Table.Td ta="right">
                      {each.cost == null ? "—" : dollars(each.cost)}
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        </Panel>
      </div>

      <Panel title={translate("charactersByDay")}>
        {translation == null ? (
          <Text size="sm" c="dimmed">
            {translate("noTranslations")}
          </Text>
        ) : (
          <BarChart
            h={200}
            data={translationData}
            dataKey="day"
            maxBarWidth={24}
            gridAxis="x"
            strokeDasharray="0"
            tickLine="none"
            valueFormatter={compact}
            series={[
              {
                name: "characters",
                label: translate("characters"),
                color: "var(--app-chart-1)",
              },
            ]}
          />
        )}
      </Panel>
    </>
  );
}

function Tile(props: { label: string; value: string; detail: string }) {
  return (
    <div className={classes.tile}>
      <Text size="xs" c="dimmed" fw={600}>
        {props.label}
      </Text>
      <Text className={classes.value}>{props.value}</Text>
      <Text size="xs" c="dimmed">
        {props.detail}
      </Text>
    </div>
  );
}

function Panel(props: {
  title: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Stack gap="md" component="section" miw={0}>
      <Group justify="space-between" gap="sm">
        <Title order={2} fz="md">
          {props.title}
        </Title>
        {props.actions}
      </Group>
      {props.children}
    </Stack>
  );
}

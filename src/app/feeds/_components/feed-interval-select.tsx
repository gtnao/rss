import { Select } from "@mantine/core";
import { useFetcher } from "react-router";
import { useTranslations } from "use-intl";
import { feedIntervals } from "@/domain/feed-schedule";

type Props = {
  // Where the choice is sent: the page of the feed.
  action: string;
  intervalMinutes: number | null;
  label?: string;
  description?: string;
};

// How often a feed is fetched: one of the intervals, or as all feeds are.
export function FeedIntervalSelect(props: Props) {
  const translate = useTranslations("components.feedInterval");
  const fetcher = useFetcher();
  // As chosen from the click, before the server has answered.
  const pending = fetcher.formData?.get("intervalMinutes");
  const shown =
    typeof pending === "string" ? pending : String(props.intervalMinutes ?? "");
  return (
    <Select
      label={props.label}
      description={props.description}
      aria-label={props.label ?? translate("label")}
      size="sm"
      w={200}
      allowDeselect={false}
      value={shown}
      data={[
        { value: "", label: translate("default") },
        ...feedIntervals.map((minutes) => ({
          value: String(minutes),
          label:
            minutes < 60
              ? translate("minutes", { count: minutes })
              : translate("hours", { count: minutes / 60 }),
        })),
      ]}
      onChange={(value) =>
        void fetcher.submit(
          { intent: "schedule", intervalMinutes: value ?? "" },
          { method: "post", action: props.action },
        )
      }
    />
  );
}

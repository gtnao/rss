import { NumberInput } from "@mantine/core";
import { useFetcher } from "react-router";
import { useTranslations } from "use-intl";
import { feedItemLimitRange } from "@/domain/settings";

type Props = { feedItemLimit: number };

// How feeds are fetched.
export function FeedSettings({ feedItemLimit }: Props) {
  const translate = useTranslations("pages.settings.feeds");
  const fetcher = useFetcher();
  return (
    <NumberInput
      label={translate("itemLimit")}
      description={translate("itemLimitDescription")}
      min={feedItemLimitRange.min}
      max={feedItemLimitRange.max}
      allowDecimal={false}
      defaultValue={feedItemLimit}
      // Kept once the field is left, with a number that is allowed.
      onBlur={(event) => {
        const value = Number(event.currentTarget.value);
        if (
          Number.isInteger(value) &&
          value >= feedItemLimitRange.min &&
          value <= feedItemLimitRange.max &&
          value !== feedItemLimit
        ) {
          void fetcher.submit(
            {
              intent: "settings",
              settings: JSON.stringify({ feedItemLimit: value }),
            },
            { method: "post" },
          );
        }
      }}
      w={200}
    />
  );
}

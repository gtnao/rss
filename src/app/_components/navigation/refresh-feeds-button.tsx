import { ActionIcon, Tooltip } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconRefresh } from "@tabler/icons-react";
import { useEffect } from "react";
import { useFetcher, useRevalidator } from "react-router";
import { useTranslations } from "use-intl";
import { routes } from "@/app/_helpers/routes";

// When, after the feeds are asked to be fetched, the page loads its data
// again to show what they brought.
const reloadAfterMs = [5_000, 15_000];

export function RefreshFeedsButton() {
  const translate = useTranslations("navigation");
  const fetcher = useFetcher<{ ok: true; feedCount: number }>();
  const { revalidate } = useRevalidator();
  const started = fetcher.data;
  useEffect(() => {
    if (started == null) {
      return;
    }
    notifications.show({
      message: translate("refreshingFeeds", { count: started.feedCount }),
    });
    const timers = reloadAfterMs.map((delay) =>
      setTimeout(() => void revalidate(), delay),
    );
    return () => timers.forEach(clearTimeout);
  }, [started, translate, revalidate]);
  return (
    <Tooltip label={translate("refreshFeeds")}>
      <ActionIcon
        variant="subtle"
        color="gray"
        size="sm"
        aria-label={translate("refreshFeeds")}
        loading={fetcher.state !== "idle"}
        onClick={() =>
          void fetcher.submit(null, {
            method: "post",
            action: routes.feeds.refresh,
          })
        }
      >
        <IconRefresh size={15} />
      </ActionIcon>
    </Tooltip>
  );
}

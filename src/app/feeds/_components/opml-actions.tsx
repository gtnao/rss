import { Button, FileButton, Group } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconDownload, IconUpload } from "@tabler/icons-react";
import { useEffect } from "react";
import { useFetcher } from "react-router";
import { useTranslations } from "use-intl";
import { routes } from "@/app/_helpers/routes";

type Imported =
  | { ok: true; addedCount: number; skippedCount: number }
  | { ok: false };

// Takes the feeds in from a list of subscriptions (OPML), and gives them
// out as one.
export function OpmlActions() {
  const translate = useTranslations("pages.feeds.manage.opml");
  const importing = useFetcher<Imported>();
  const result = importing.data;
  useEffect(() => {
    if (result == null) {
      return;
    }
    notifications.show(
      result.ok
        ? {
            message: translate("imported", {
              added: result.addedCount,
              skipped: result.skippedCount,
            }),
          }
        : { color: "red", message: translate("failed") },
    );
  }, [result, translate]);
  return (
    <Group gap="xs" wrap="nowrap">
      <FileButton
        accept=".opml,.xml,text/xml,application/xml,text/x-opml"
        onChange={(file) => {
          if (file == null) {
            return;
          }
          const body = new FormData();
          body.set("file", file);
          void importing.submit(body, {
            method: "post",
            action: routes.feeds.opml,
            encType: "multipart/form-data",
          });
        }}
      >
        {(props) => (
          <Button
            {...props}
            variant="default"
            size="xs"
            leftSection={<IconUpload size={15} />}
            loading={importing.state !== "idle"}
          >
            {translate("import")}
          </Button>
        )}
      </FileButton>
      <Button
        component="a"
        href={routes.feeds.opml}
        download
        variant="default"
        size="xs"
        leftSection={<IconDownload size={15} />}
      >
        {translate("export")}
      </Button>
    </Group>
  );
}

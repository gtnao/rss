import { Button, Group, Radio, Stack, Text } from "@mantine/core";
import { useState } from "react";
import { useNavigation, useSubmit } from "react-router";
import { useTranslations } from "use-intl";
import classes from "./page-link-choice.module.css";

type Props = {
  // The page to be followed.
  url: string;
  // The lists of links it could be followed by, the likeliest first.
  groups: { pattern: string; links: { url: string; title: string }[] }[];
  // As chosen when the page was asked for.
  automation: { autoTranslate: boolean; autoSummarize: boolean };
};

const shownGroups = 4;
const shownLinks = 4;

// For a page without a feed: which of its lists of links are its articles.
export function PageLinkChoice({ url, groups, automation }: Props) {
  const translate = useTranslations("pages.feeds.new.page");
  const submit = useSubmit();
  const submitting = useNavigation().state !== "idle";
  const [pattern, setPattern] = useState(groups[0]?.pattern ?? "");
  return (
    <Stack gap="md" mt="xl">
      <div>
        <Text fw={700}>{translate("title")}</Text>
        <Text size="sm" c="dimmed">
          {translate("description")}
        </Text>
      </div>
      <Radio.Group value={pattern} onChange={setPattern}>
        <Stack gap="sm">
          {groups.slice(0, shownGroups).map((group) => (
            <Radio.Card
              key={group.pattern}
              value={group.pattern}
              className={classes.card}
            >
              <Group wrap="nowrap" align="flex-start" gap="sm">
                <Radio.Indicator mt={2} />
                <div className={classes.body}>
                  <Text size="sm" fw={650} className={classes.pattern}>
                    {group.pattern}
                  </Text>
                  <Text size="xs" c="dimmed">
                    {translate("count", { count: group.links.length })}
                  </Text>
                  <ul className={classes.links}>
                    {group.links.slice(0, shownLinks).map((link) => (
                      <li key={link.url}>{link.title}</li>
                    ))}
                  </ul>
                </div>
              </Group>
            </Radio.Card>
          ))}
        </Stack>
      </Radio.Group>
      <Group justify="flex-end">
        <Button
          loading={submitting}
          onClick={() =>
            void submit(
              { url, linkPattern: pattern, ...automation },
              { method: "post" },
            )
          }
        >
          {translate("submit")}
        </Button>
      </Group>
    </Stack>
  );
}

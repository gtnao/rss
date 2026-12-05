import { Button, Select } from "@mantine/core";
import { IconListDetails } from "@tabler/icons-react";
import { Link } from "react-router";
import { useTranslations } from "use-intl";
import { routes } from "@/app/_helpers/routes";
import { useTranslationLanguageName } from "@/app/_helpers/use-content-language";
import { mutedKeywordLimit, mutedTopicsLength } from "@/domain/mute";
import {
  feedFetchIntervalRange,
  feedItemLimitRange,
  type Settings,
} from "@/domain/settings";
import { ClipBookmarklet } from "./clip-bookmarklet";
import {
  SettingNumber,
  SettingSwitch,
  SettingTags,
  SettingText,
  useSaveSettings,
} from "./setting-fields";
import { SettingGroup, SettingRow } from "./setting-layout";

// For how many days articles can be set to be kept.
const retentionChoices = [30, 60, 90, 180, 365];

type Props = {
  settings: Pick<
    Settings,
    | "feedItemLimit"
    | "feedFetchIntervalMinutes"
    | "newFeedAutoTranslate"
    | "newFeedAutoSummarize"
    | "mutedKeywords"
    | "mutedTopics"
    | "articleRetentionDays"
    | "retainUnread"
    | "groupStories"
  >;
  // Whether there is what the settings that need a service ask.
  available: { ai: boolean; stories: boolean };
};

// How feeds are fetched, what is kept of what they bring and for how long,
// and how to clip a page.
export function FeedsPanel({ settings, available }: Props) {
  const translate = useTranslations("pages.settings");
  const language = useTranslationLanguageName();
  const save = useSaveSettings();
  const kept = settings.articleRetentionDays;
  return (
    <>
      <SettingGroup
        title={translate("feeds.title")}
        description={
          <Button
            component={Link}
            to={routes.feeds.manage}
            variant="subtle"
            size="compact-sm"
            ml={-8}
            leftSection={<IconListDetails size={15} />}
          >
            {translate("feeds.manage")}
          </Button>
        }
      >
        <SettingRow
          label={translate("feeds.fetchInterval")}
          description={translate("feeds.fetchIntervalDescription", {
            ...feedFetchIntervalRange,
          })}
        >
          <SettingNumber
            name="feedFetchIntervalMinutes"
            label={translate("feeds.fetchInterval")}
            value={settings.feedFetchIntervalMinutes}
            range={feedFetchIntervalRange}
            suffix={translate("feeds.minutes")}
          />
        </SettingRow>
        <SettingRow
          label={translate("feeds.itemLimit")}
          description={translate("feeds.itemLimitDescription")}
        >
          <SettingNumber
            name="feedItemLimit"
            label={translate("feeds.itemLimit")}
            value={settings.feedItemLimit}
            range={feedItemLimitRange}
          />
        </SettingRow>
        <SettingRow
          label={translate("feeds.newFeedAutoTranslate", { language })}
          description={translate("feeds.newFeedDescription")}
        >
          <SettingSwitch
            name="newFeedAutoTranslate"
            label={translate("feeds.newFeedAutoTranslate", { language })}
            checked={settings.newFeedAutoTranslate}
          />
        </SettingRow>
        <SettingRow
          label={translate("feeds.newFeedAutoSummarize")}
          description={translate("feeds.newFeedDescription")}
        >
          <SettingSwitch
            name="newFeedAutoSummarize"
            label={translate("feeds.newFeedAutoSummarize")}
            checked={settings.newFeedAutoSummarize}
          />
        </SettingRow>
      </SettingGroup>

      <SettingGroup
        title={translate("mute.title")}
        description={translate("mute.description")}
      >
        <SettingRow
          stacked
          label={translate("mute.keywords")}
          description={translate("mute.keywordsDescription")}
        >
          <SettingTags
            name="mutedKeywords"
            label={translate("mute.keywords")}
            placeholder={translate("mute.keywordsPlaceholder")}
            value={settings.mutedKeywords}
            limit={mutedKeywordLimit}
          />
        </SettingRow>
        <SettingRow
          stacked
          label={translate("mute.topics")}
          description={translate(
            available.ai ? "mute.topicsDescription" : "mute.topicsUnavailable",
          )}
        >
          <SettingText
            name="mutedTopics"
            label={translate("mute.topics")}
            placeholder={translate("mute.topicsPlaceholder")}
            value={settings.mutedTopics}
            maxLength={mutedTopicsLength.max}
          />
        </SettingRow>
      </SettingGroup>

      <SettingGroup
        title={translate("articles.title")}
        description={translate("articles.description")}
      >
        <SettingRow
          label={translate("articles.retention")}
          description={translate("articles.retentionDescription")}
        >
          <Select
            aria-label={translate("articles.retention")}
            allowDeselect={false}
            w={260}
            maw="100%"
            defaultValue={String(kept ?? "")}
            data={[
              { value: "", label: translate("articles.keepForever") },
              ...[
                ...new Set([
                  ...retentionChoices,
                  ...(kept == null ? [] : [kept]),
                ]),
              ]
                .sort((one, other) => one - other)
                .map((days) => ({
                  value: String(days),
                  label: translate("articles.keepDays", { days }),
                })),
            ]}
            onChange={(value) =>
              save({
                articleRetentionDays:
                  value == null || value === "" ? null : Number(value),
              })
            }
          />
        </SettingRow>
        <SettingRow
          label={translate("articles.retainUnread")}
          description={translate("articles.retainUnreadDescription")}
        >
          <SettingSwitch
            name="retainUnread"
            label={translate("articles.retainUnread")}
            checked={settings.retainUnread}
          />
        </SettingRow>
        <SettingRow
          label={translate("articles.groupStories")}
          description={translate(
            available.stories
              ? "articles.groupStoriesDescription"
              : "articles.groupStoriesUnavailable",
          )}
        >
          <SettingSwitch
            name="groupStories"
            label={translate("articles.groupStories")}
            checked={settings.groupStories}
          />
        </SettingRow>
      </SettingGroup>

      <SettingGroup title={translate("clipping")}>
        <SettingRow stacked>
          <ClipBookmarklet />
        </SettingRow>
      </SettingGroup>
    </>
  );
}

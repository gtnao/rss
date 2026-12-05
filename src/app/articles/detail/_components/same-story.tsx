import { Text } from "@mantine/core";
import { IconFiles } from "@tabler/icons-react";
import { Link } from "react-router";
import { useTranslations } from "use-intl";
import { routes } from "@/app/_helpers/routes";
import classes from "../page.module.css";

type Props = {
  articles: { id: string; title: string; feedTitle: string | null }[];
};

// The articles of other feeds that tell the same story as this one.
export function SameStory({ articles }: Props) {
  const translate = useTranslations("pages.articles.detail");
  if (articles.length === 0) {
    return null;
  }
  return (
    <section className={classes.summary}>
      <h2 className={classes.summaryTitle}>
        <IconFiles size={14} />
        {translate("sameStory")}
      </h2>
      <ul className={classes.sameStory}>
        {articles.map((other) => (
          <li key={other.id}>
            <Link to={routes.articles.detail(other.id)}>{other.title}</Link>
            {other.feedTitle != null && (
              <Text span size="xs" c="dimmed" ml={6}>
                {other.feedTitle}
              </Text>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

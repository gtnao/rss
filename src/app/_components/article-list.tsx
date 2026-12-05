import { Anchor, Stack, Text } from "@mantine/core";
import { Link } from "react-router";
import { useFormatter } from "use-intl";
import { routes } from "@/app/_helpers/routes";

type Props = {
  articles: {
    id: string;
    title: string;
    excerpt: string | null;
    publishedAt: Date | null;
  }[];
};

export function ArticleList({ articles }: Props) {
  const format = useFormatter();
  return (
    <Stack gap="lg">
      {articles.map((article) => (
        <Stack key={article.id} gap={4} component="article">
          <Anchor
            component={Link}
            to={routes.articles.detail(article.id)}
            fw={600}
            style={{ overflowWrap: "anywhere" }}
          >
            {article.title}
          </Anchor>
          {article.excerpt != null && (
            <Text size="sm" c="dimmed" lineClamp={2}>
              {article.excerpt}
            </Text>
          )}
          {article.publishedAt != null && (
            <Text size="xs" c="dimmed">
              {format.dateTime(article.publishedAt, {
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </Text>
          )}
        </Stack>
      ))}
    </Stack>
  );
}

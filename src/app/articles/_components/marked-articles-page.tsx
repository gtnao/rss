import { EmptyState, Group } from "@mantine/core";
import type { ReactNode } from "react";
import { ArticleList, ListLayoutSwitch } from "@/app/_components/article-list";
import { PageContainer } from "@/components/page-container";
import { PageHeader } from "@/components/page-header";
import type { ArticlePage } from "@/queries/article";

type Props = {
  title: string;
  actions?: ReactNode;
  page: ArticlePage;
  // Says of each article why it suits the reader.
  showRecommendation?: boolean;
  empty: { icon: ReactNode; title: string; description: string };
};

// The articles carrying one mark: the favorites, those kept for later, or
// those clipped.
export function MarkedArticlesPage({
  title,
  actions,
  page,
  showRecommendation = false,
  empty,
}: Props) {
  return (
    <PageContainer>
      <PageHeader
        title={title}
        actions={
          <Group gap="xs" wrap="nowrap">
            {page.articles.length > 0 && <ListLayoutSwitch />}
            {actions}
          </Group>
        }
      />
      {page.articles.length === 0 ? (
        <EmptyState
          mt="xl"
          icon={empty.icon}
          title={empty.title}
          description={empty.description}
        />
      ) : (
        <ArticleList page={page} showRecommendation={showRecommendation} />
      )}
    </PageContainer>
  );
}

import { EmptyState } from "@mantine/core";
import type { ReactNode } from "react";
import { ArticleList } from "@/app/_components/article-list";
import { PageContainer } from "@/components/page-container";
import { PageHeader } from "@/components/page-header";
import type { ArticlePage } from "@/queries/article";

type Props = {
  title: string;
  actions?: ReactNode;
  page: ArticlePage;
  empty: { icon: ReactNode; title: string; description: string };
};

// The articles carrying one mark: the favorites, those kept for later, or
// those clipped.
export function MarkedArticlesPage({ title, actions, page, empty }: Props) {
  return (
    <PageContainer>
      <PageHeader title={title} actions={actions} />
      {page.articles.length === 0 ? (
        <EmptyState
          mt="xl"
          icon={empty.icon}
          title={empty.title}
          description={empty.description}
        />
      ) : (
        <ArticleList page={page} />
      )}
    </PageContainer>
  );
}

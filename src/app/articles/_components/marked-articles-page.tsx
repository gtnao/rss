import { EmptyState } from "@mantine/core";
import type { ReactNode } from "react";
import { ArticleList } from "@/app/_components/article-list";
import { PageContainer } from "@/components/page-container";
import { PageHeader } from "@/components/page-header";
import type { ArticlePage } from "@/queries/article";

type Props = {
  title: string;
  page: ArticlePage;
  empty: { icon: ReactNode; title: string; description: string };
};

// The articles carrying one mark: the favorites, or those kept for later.
export function MarkedArticlesPage({ title, page, empty }: Props) {
  return (
    <PageContainer>
      <PageHeader title={title} />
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

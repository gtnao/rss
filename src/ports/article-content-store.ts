export interface ArticleContentStore {
  put(args: { articleId: string; html: string }): Promise<void>;
}

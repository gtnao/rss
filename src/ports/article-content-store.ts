// Where the text of articles is kept, apart from the database.
export interface ArticleContentStore {
  put(args: { articleId: string; markdown: string }): Promise<void>;
  // Null until the article's content has been fetched.
  get(args: { articleId: string }): Promise<string | null>;
  putTranslation(args: { articleId: string; markdown: string }): Promise<void>;
  // Null until the article has been translated.
  getTranslation(args: { articleId: string }): Promise<string | null>;
  // Removes all that is kept of the articles.
  delete(args: { articleIds: string[] }): Promise<void>;
}

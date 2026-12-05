// Where the icon of a website is found.
export interface SiteIconSource {
  // Null when the site cannot be reached.
  find(args: { siteUrl: string }): Promise<string | null>;
}

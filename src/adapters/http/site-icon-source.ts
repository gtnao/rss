import { readText } from "@/adapters/http/read-text";
import { siteIconUrl } from "@/lib/site-icon";
import type { SiteIconSource } from "@/ports/site-icon-source";

type Config = { timeoutMs: number; maxBytes: number };

export function createHttpSiteIconSource(config: Config): SiteIconSource {
  return {
    async find({ siteUrl }) {
      const html = await readText(siteUrl, {
        ...config,
        accept: "text/html, application/xhtml+xml",
      });
      return html == null ? null : siteIconUrl({ html, url: siteUrl });
    },
  };
}

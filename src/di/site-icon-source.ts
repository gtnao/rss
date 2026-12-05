import { createHttpSiteIconSource } from "@/adapters/http/site-icon-source";
import type { SiteIconSource } from "@/ports/site-icon-source";

export function getSiteIconSource(): SiteIconSource {
  siteIconSource ??= createHttpSiteIconSource({
    timeoutMs: 5_000,
    maxBytes: 2_000_000,
  });
  return siteIconSource;
}

let siteIconSource: SiteIconSource | undefined;

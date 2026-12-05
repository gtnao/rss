import type { SiteIconSource } from "@/ports/site-icon-source";

export function getSiteIconSource(): SiteIconSource {
  return {
    async find(args) {
      return (await source()).find(args);
    },
  };
}

// Loaded when first asked: reading pages takes large libraries, and an
// instance of the Worker that reads none would pay for them as it starts.
async function source(): Promise<SiteIconSource> {
  siteIconSource ??= (
    await import("@/adapters/http/site-icon-source")
  ).createHttpSiteIconSource({ timeoutMs: 5_000, maxBytes: 2_000_000 });
  return siteIconSource;
}

let siteIconSource: SiteIconSource | undefined;

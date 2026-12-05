import { parseHTML } from "linkedom";

// The icon a page names for itself, or the address a site keeps one at by
// convention when the page names none.
export function siteIconUrl(input: { html: string; url: string }): string {
  const { document } = parseHTML(input.html);
  const candidates = [...document.querySelectorAll("link[rel][href]")]
    .map((link) => ({
      rel: (link.getAttribute("rel") ?? "").toLowerCase().split(/\s+/),
      href: link.getAttribute("href") ?? "",
    }))
    .filter(
      ({ rel }) => rel.includes("icon") || rel.includes("apple-touch-icon"),
    )
    // A plain icon before a touch icon, which is larger than is shown.
    .sort(
      (a, b) =>
        Number(a.rel.includes("apple-touch-icon")) -
        Number(b.rel.includes("apple-touch-icon")),
    );
  for (const { href } of candidates) {
    const icon = URL.parse(href.trim(), input.url);
    if (icon?.protocol === "https:" || icon?.protocol === "http:") {
      return icon.href;
    }
  }
  return new URL("/favicon.ico", input.url).href;
}

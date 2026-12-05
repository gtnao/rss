export function parseHttpUrl(value: string): URL | null {
  const url = URL.parse(value);
  if (url == null || (url.protocol !== "http:" && url.protocol !== "https:")) {
    return null;
  }
  return url;
}

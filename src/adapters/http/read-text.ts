type Config = { timeoutMs: number; maxBytes: number; accept: string };

// Stops at maxBytes instead of trusting Content-Length, which a server is free
// to leave out or get wrong. Returns null for whatever cannot be read.
export async function readText(
  url: string,
  config: Config,
): Promise<string | null> {
  try {
    const response = await fetch(url, {
      headers: { accept: config.accept },
      signal: AbortSignal.timeout(config.timeoutMs),
    });
    if (!response.ok || response.body == null) {
      return null;
    }
    const reader = response.body.getReader();
    const decoder = textDecoder(response.headers.get("content-type"));
    let text = "";
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      size += value.byteLength;
      if (size > config.maxBytes) {
        await reader.cancel();
        return null;
      }
      text += decoder.decode(value, { stream: true });
    }
    return text + decoder.decode();
  } catch {
    return null;
  }
}

function textDecoder(contentType: string | null): TextDecoder {
  const charset = contentType?.match(/charset=["']?([^"';\s]+)/i)?.[1];
  if (charset != null) {
    try {
      return new TextDecoder(charset);
    } catch {
      // A charset this runtime does not know: read as UTF-8.
    }
  }
  return new TextDecoder();
}

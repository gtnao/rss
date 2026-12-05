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
    const chunks: Uint8Array[] = [];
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
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return textDecoder(response.headers.get("content-type"), bytes).decode(
      bytes,
    );
  } catch {
    return null;
  }
}

// How far into a document its own statement of its encoding is looked for.
const declarationBytes = 2048;

// The encoding the server names, or else the one the document names itself:
// pages in Shift_JIS or EUC-JP often say so only in a meta element. UTF-8
// when neither does, or when this runtime does not know the one named.
function textDecoder(contentType: string | null, bytes: Uint8Array) {
  const named =
    contentType?.match(/charset=["']?([^"';\s]+)/i)?.[1] ??
    declaredCharset(bytes);
  if (named != null) {
    try {
      return new TextDecoder(named);
    } catch {
      // A charset this runtime does not know: read as UTF-8.
    }
  }
  return new TextDecoder();
}

function declaredCharset(bytes: Uint8Array): string | null {
  // The statement is in ASCII in every encoding a page is likely to be in.
  const head = new TextDecoder("latin1").decode(
    bytes.subarray(0, declarationBytes),
  );
  return (
    head.match(/<\?xml\s[^?]*encoding\s*=\s*["']([^"']+)/i)?.[1] ??
    head.match(/<meta\s[^>]*charset\s*=\s*["']?([^"'\s;>]+)/i)?.[1] ??
    null
  );
}

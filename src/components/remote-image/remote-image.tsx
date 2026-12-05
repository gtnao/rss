import { type ComponentProps, useEffect, useRef, useState } from "react";

type Props = Omit<
  ComponentProps<"img">,
  "src" | "alt" | "loading" | "referrerPolicy" | "onError" | "onLoad"
> & {
  src: string;
  alt?: string;
  // For a picture in view as the page opens: loaded and drawn with the page,
  // not a moment after it. The others wait until they come near.
  eager?: boolean;
};

// The pictures already loaded since the app was opened. The browser holds
// these, so that drawing one again costs nothing: it is drawn with the page
// wherever it turns up again (a list come back to, or drawn anew), not a
// moment after it.
const loaded = new Set<string>();

// A picture kept on someone else's server: shows nothing when it cannot be
// loaded, and does not tell that server which page asked for it.
export function RemoteImage({ src, alt = "", eager = false, ...props }: Props) {
  const image = useRef<HTMLImageElement>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  // A picture can fail, or be there, before the page's script is there to
  // hear of it.
  useEffect(() => {
    const element = image.current;
    if (element?.complete) {
      if (element.naturalWidth === 0) {
        setFailedSrc(src);
      } else {
        loaded.add(src);
      }
    }
  }, [src]);
  if (failedSrc === src) {
    return null;
  }
  // Read as the picture is first drawn only: on the server, and so as the
  // page takes over from it, nothing is loaded yet.
  const atOnce = eager || loaded.has(src);
  return (
    <img
      {...props}
      ref={image}
      src={src}
      alt={alt}
      loading={atOnce ? "eager" : "lazy"}
      decoding={atOnce ? "sync" : "async"}
      referrerPolicy="no-referrer"
      onLoad={() => loaded.add(src)}
      onError={() => setFailedSrc(src)}
    />
  );
}

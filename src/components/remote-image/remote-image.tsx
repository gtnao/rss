import { type ComponentProps, useEffect, useRef, useState } from "react";

type Props = Omit<
  ComponentProps<"img">,
  "src" | "alt" | "loading" | "referrerPolicy" | "onError"
> & { src: string; alt?: string };

// A picture kept on someone else's server: shows nothing when it cannot be
// loaded, and does not tell that server which page asked for it.
export function RemoteImage({ src, alt = "", ...props }: Props) {
  const image = useRef<HTMLImageElement>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  // A picture can fail before the page's script is there to hear of it.
  useEffect(() => {
    const element = image.current;
    if (element?.complete && element.naturalWidth === 0) {
      setFailedSrc(src);
    }
  }, [src]);
  if (failedSrc === src) {
    return null;
  }
  return (
    <img
      {...props}
      ref={image}
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailedSrc(src)}
    />
  );
}

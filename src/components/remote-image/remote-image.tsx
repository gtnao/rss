import { type ComponentProps, useEffect, useRef, useState } from "react";

type Props = Omit<
  ComponentProps<"img">,
  "src" | "alt" | "loading" | "referrerPolicy" | "onError"
> & {
  src: string;
  alt?: string;
  // For a picture in view as the page opens: loaded and drawn with the page,
  // not a moment after it. The others wait until they come near.
  eager?: boolean;
};

// A picture kept on someone else's server: shows nothing when it cannot be
// loaded, and does not tell that server which page asked for it.
export function RemoteImage({ src, alt = "", eager = false, ...props }: Props) {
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
      loading={eager ? "eager" : "lazy"}
      decoding={eager ? "sync" : "async"}
      referrerPolicy="no-referrer"
      onError={() => setFailedSrc(src)}
    />
  );
}

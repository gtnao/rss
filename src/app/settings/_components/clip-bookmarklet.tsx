import { Code, Text } from "@mantine/core";
import { IconPaperclip } from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "use-intl";
import { routes } from "@/app/_helpers/routes";
import classes from "./clip-bookmarklet.module.css";

// A link to keep in the browser's bookmarks bar, which opens the form for
// clipping with the page it is used on filled in.
export function ClipBookmarklet() {
  const translate = useTranslations("pages.settings");
  const link = useRef<HTMLAnchorElement>(null);
  const [clipUrl, setClipUrl] = useState(`${routes.clips.new()}?url=`);
  // Set on the element itself: React does not render an address that runs
  // script. It needs the site's own address, which only the browser knows.
  useEffect(() => {
    const address = `${window.location.origin}${routes.clips.new()}?url=`;
    setClipUrl(address);
    const target = JSON.stringify(address);
    link.current?.setAttribute(
      "href",
      `javascript:void(location.href=${target}+encodeURIComponent(location.href))`,
    );
  }, []);
  return (
    <div>
      <Text size="sm" c="dimmed" mb="sm">
        {translate("bookmarkletDescription")}
      </Text>
      <a
        ref={link}
        // Until the browser has set the real one.
        href={routes.clips.new()}
        className={classes.bookmarklet}
      >
        <IconPaperclip size={15} />
        {translate("bookmarkletLabel")}
      </a>
      <Text size="sm" c="dimmed" mt="lg" mb="xs">
        {translate("shareDescription")}
      </Text>
      <Code block className={classes.address}>
        {clipUrl}
      </Code>
    </div>
  );
}

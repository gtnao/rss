import { Text } from "@mantine/core";
import { IconPaperclip } from "@tabler/icons-react";
import { useEffect, useRef } from "react";
import { useTranslations } from "use-intl";
import { routes } from "@/app/_helpers/routes";
import classes from "./clip-bookmarklet.module.css";

// A link to keep in the browser's bookmarks bar, which opens the form for
// clipping with the page it is used on filled in.
export function ClipBookmarklet() {
  const translate = useTranslations("pages.settings");
  const link = useRef<HTMLAnchorElement>(null);
  // Set on the element itself: React does not render an address that runs
  // script. It needs the site's own address, which only the browser knows.
  useEffect(() => {
    const target = JSON.stringify(
      `${window.location.origin}${routes.clips.new()}?url=`,
    );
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
    </div>
  );
}

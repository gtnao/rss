import { Avatar } from "@mantine/core";

type Props = {
  feed: { title: string; iconUrl: string | null };
  size?: "xs" | "sm" | "md" | "lg";
};

// Stands for a feed where it is named: its site's icon, or where there is
// none or it cannot be loaded, its initial in a color that is always the same
// for the same title.
export function FeedAvatar({ feed, size = "sm" }: Props) {
  return (
    <Avatar
      src={feed.iconUrl}
      name={feed.title}
      color="initials"
      size={size}
      radius="sm"
      alt=""
      imageProps={{ referrerPolicy: "no-referrer", loading: "lazy" }}
    />
  );
}

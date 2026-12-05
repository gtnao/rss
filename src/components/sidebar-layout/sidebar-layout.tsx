import { AppShell, Burger, Group, Text } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { type ReactNode, useEffect } from "react";
import classes from "./sidebar-layout.module.css";

type Props = {
  title: string;
  openLabel: string;
  navbar: ReactNode;
  // Changes when the page does, which closes the navigation on a narrow
  // screen.
  locationKey: string;
  // The header a narrow screen has in place of the sidebar. Left out on a
  // page that brings its own way back.
  withHeader?: boolean;
  children: ReactNode;
};

export function SidebarLayout({
  title,
  openLabel,
  navbar,
  locationKey,
  withHeader = true,
  children,
}: Props) {
  const [opened, { toggle, close }] = useDisclosure();
  // biome-ignore lint/correctness/useExhaustiveDependencies: locationKey is what triggers this.
  useEffect(() => close(), [locationKey]);
  return (
    <AppShell
      header={{ height: { base: withHeader ? 52 : 0, md: 0 } }}
      navbar={{ width: 272, breakpoint: "md", collapsed: { mobile: !opened } }}
      padding={0}
    >
      <AppShell.Header
        hiddenFrom="md"
        className={classes.header}
        display={withHeader ? undefined : "none"}
      >
        <Group h="100%" px="md" gap="sm" wrap="nowrap">
          <Burger
            opened={opened}
            onClick={toggle}
            size="sm"
            aria-label={openLabel}
          />
          <Text fw={700}>{title}</Text>
        </Group>
      </AppShell.Header>
      <AppShell.Navbar className={classes.navbar}>{navbar}</AppShell.Navbar>
      <AppShell.Main className={classes.main}>{children}</AppShell.Main>
    </AppShell>
  );
}

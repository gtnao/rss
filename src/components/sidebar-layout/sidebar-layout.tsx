import { AppShell, Burger, Group, Text } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { type ReactNode, useEffect } from "react";

type Props = {
  title: string;
  openLabel: string;
  navbar: ReactNode;
  // Changes when the page does, which closes the navigation on a narrow
  // screen.
  locationKey: string;
  children: ReactNode;
};

export function SidebarLayout({
  title,
  openLabel,
  navbar,
  locationKey,
  children,
}: Props) {
  const [opened, { toggle, close }] = useDisclosure();
  // biome-ignore lint/correctness/useExhaustiveDependencies: locationKey is what triggers this.
  useEffect(() => close(), [locationKey]);
  return (
    <AppShell
      header={{ height: { base: 48, md: 0 } }}
      navbar={{ width: 260, breakpoint: "md", collapsed: { mobile: !opened } }}
      padding="md"
    >
      <AppShell.Header hiddenFrom="md">
        <Group h="100%" px="md" gap="sm">
          <Burger
            opened={opened}
            onClick={toggle}
            size="sm"
            aria-label={openLabel}
          />
          <Text fw={600}>{title}</Text>
        </Group>
      </AppShell.Header>
      <AppShell.Navbar p="sm">{navbar}</AppShell.Navbar>
      <AppShell.Main>{children}</AppShell.Main>
    </AppShell>
  );
}

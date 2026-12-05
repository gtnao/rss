import { Group, Stack, Text, Title } from "@mantine/core";
import type { ReactNode } from "react";

type Props = {
  title: string;
  // Shown before the title, such as a picture of what the page is about.
  leading?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
};

export function PageHeader({ title, leading, description, actions }: Props) {
  return (
    // The actions go under the title where there is no room beside it.
    <Group justify="space-between" align="flex-start" gap="sm" mb="xl">
      <Group
        gap="md"
        wrap="nowrap"
        align="center"
        miw={0}
        style={{ flex: "1 1 16rem" }}
      >
        {leading}
        <Stack gap={2} miw={0}>
          <Title order={1} style={{ overflowWrap: "anywhere" }}>
            {title}
          </Title>
          {description != null && (
            <Text size="sm" c="dimmed" component="div">
              {description}
            </Text>
          )}
        </Stack>
      </Group>
      {actions}
    </Group>
  );
}

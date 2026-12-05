import { Group, Title } from "@mantine/core";
import type { ReactNode } from "react";

type Props = { title: string; actions?: ReactNode };

export function PageHeader({ title, actions }: Props) {
  return (
    <Group justify="space-between" wrap="nowrap" mb="lg">
      <Title order={1} size="h3" style={{ overflowWrap: "anywhere" }}>
        {title}
      </Title>
      {actions}
    </Group>
  );
}

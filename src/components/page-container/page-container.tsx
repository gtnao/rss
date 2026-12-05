import { Container } from "@mantine/core";
import type { ReactNode } from "react";

type Props = { size?: "sm" | "md"; children: ReactNode };

export function PageContainer({ size = "md", children }: Props) {
  return (
    <Container size={size} px={0}>
      {children}
    </Container>
  );
}

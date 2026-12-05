import { Container, Title } from "@mantine/core";

export function meta() {
  return [{ title: "rss" }];
}

export default function Home() {
  return (
    <Container py="xl">
      <Title>rss</Title>
    </Container>
  );
}

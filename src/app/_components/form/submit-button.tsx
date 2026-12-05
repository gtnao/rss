import { Button } from "@mantine/core";
import type { ReactNode } from "react";
import { useNavigation } from "react-router";

type Props = { children: ReactNode };

// Loading from the moment the form is sent until the next page is ready,
// which also keeps it from being sent twice.
export function SubmitButton({ children }: Props) {
  const navigation = useNavigation();
  return (
    <Button type="submit" loading={navigation.state !== "idle"}>
      {children}
    </Button>
  );
}

import { Alert } from "@mantine/core";

type Props = { message: string | undefined };

export function FormError({ message }: Props) {
  if (message == null) {
    return null;
  }
  return (
    <Alert color="red" role="alert">
      {message}
    </Alert>
  );
}

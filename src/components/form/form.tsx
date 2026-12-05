import type { ComponentProps } from "react";

type Props = Omit<ComponentProps<"form">, "method">;

// Posts even when sent before the page's script has loaded, so what was typed
// never goes into the address.
export function Form(props: Props) {
  return <form {...props} method="post" />;
}

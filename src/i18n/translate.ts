import { createTranslator } from "use-intl/core";
import { locale, messages } from "@/i18n/config";

// For where there is no React: loaders, actions and meta. Components call
// useTranslations.
export function getTranslations() {
  return createTranslator({ locale, messages });
}

export type Translate = ReturnType<typeof getTranslations>;

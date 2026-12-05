import { useRouteLoaderData } from "react-router";
import { useLocale } from "use-intl";
import type { loader as layoutLoader } from "@/app/layout";

// The name, in the app's language, of the language articles are translated
// into.
export function useTranslationLanguageName(): string {
  const locale = useLocale();
  const language =
    useRouteLoaderData<typeof layoutLoader>("layout")?.translationLanguage ??
    locale;
  return languageName(language, locale);
}

export function languageName(language: string, locale: string): string {
  return (
    new Intl.DisplayNames([locale], { type: "language" }).of(language) ??
    language
  );
}

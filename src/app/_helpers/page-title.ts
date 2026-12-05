import { getTranslations } from "@/i18n/translate";

export function pageTitle(page: string) {
  const translate = getTranslations();
  return translate("app.pageTitle", { page, parent: translate("app.name") });
}

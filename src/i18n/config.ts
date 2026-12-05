import { type AppLanguage, defaultAppLanguage } from "@/domain/language";
import { defaultTimeZone } from "@/domain/settings";
import en from "../../messages/en.json";
import ja from "../../messages/ja.json";

export type Messages = typeof ja;

// English is held to the shape of Japanese, which the keys are typed by.
const all: Record<AppLanguage, Messages> = { ja, en };

export function messagesOf(locale: AppLanguage): Messages {
  return all[locale];
}

// The same in every language.
export const appName = ja.app.name;

// The language and the zone a request is answered in. The Worker runs in UTC
// and the browser in its own zone: without one zone for both, a date
// rendered on the server differs from the one the browser renders over it.
export type Place = { locale: AppLanguage; timeZone: string };

export const defaultPlace: Place = {
  locale: defaultAppLanguage,
  timeZone: defaultTimeZone,
};

import { createTranslator } from "use-intl/core";
import { appLanguages } from "@/domain/language";
import { defaultPlace, messagesOf, type Place } from "@/i18n/config";

// Where the server reads the place of the request it is answering from. Set
// by the Worker, which keeps one for each request.
let requestPlace: () => Place | undefined = () => undefined;

export function setRequestPlace(read: () => Place | undefined): void {
  requestPlace = read;
}

// The language and zone of the request being answered. In the browser, of
// the page as the server rendered it.
export function currentPlace(): Place {
  const place = requestPlace();
  if (place != null) {
    return place;
  }
  if (typeof document === "undefined") {
    return defaultPlace;
  }
  const { lang, dataset } = document.documentElement;
  return {
    locale: appLanguages.find((each) => each === lang) ?? defaultPlace.locale,
    timeZone: dataset.timeZone ?? defaultPlace.timeZone,
  };
}

// For where there is no React: loaders, actions and meta. Components call
// useTranslations.
export function getTranslations() {
  const { locale } = currentPlace();
  return createTranslator({ locale, messages: messagesOf(locale) });
}

export type Translate = ReturnType<typeof getTranslations>;

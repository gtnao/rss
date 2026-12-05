import type messages from "../../messages/ja.json";

declare module "use-intl" {
  interface AppConfig {
    Locale: "ja";
    Messages: typeof messages;
  }
}

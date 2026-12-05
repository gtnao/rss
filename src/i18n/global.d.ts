import type { AppLanguage } from "@/domain/language";
import type { Messages } from "./config";

declare module "use-intl" {
  interface AppConfig {
    Locale: AppLanguage;
    Messages: Messages;
  }
}

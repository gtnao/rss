import "@mantine/core/styles.css";
import "@mantine/code-highlight/styles.css";
import {
  ColorSchemeScript,
  EmptyState,
  MantineProvider,
  mantineHtmlProps,
} from "@mantine/core";
import type { ReactNode } from "react";
import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
} from "react-router";
import { IntlProvider, useTranslations } from "use-intl";
import { locale, messages, timeZone } from "@/i18n/config";
import type { Route } from "./+types/root";

export function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang={locale} {...mantineHtmlProps}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <ColorSchemeScript />
        <Meta />
        <Links />
      </head>
      <body>
        <IntlProvider locale={locale} messages={messages} timeZone={timeZone}>
          <MantineProvider>{children}</MantineProvider>
        </IntlProvider>
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  return <Outlet />;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const translate = useTranslations();
  const notFound = isRouteErrorResponse(error) && error.status === 404;
  return (
    <EmptyState
      mt="xl"
      title={translate(notFound ? "errors.notFound" : "errors.unexpected")}
    />
  );
}

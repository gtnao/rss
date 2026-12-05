import "@mantine/core/styles.css";
import "@mantine/code-highlight/styles.css";
import "@mantine/nprogress/styles.css";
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
import { PageLoadingBar } from "./_components/navigation-progress";
import type { Route } from "./+types/root";
import { cssVariablesResolver, theme } from "./theme";

export function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang={locale} {...mantineHtmlProps}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <ColorSchemeScript defaultColorScheme="auto" />
        <Meta />
        <Links />
      </head>
      <body>
        <IntlProvider locale={locale} messages={messages} timeZone={timeZone}>
          <MantineProvider
            theme={theme}
            cssVariablesResolver={cssVariablesResolver}
            defaultColorScheme="auto"
          >
            <PageLoadingBar />
            {children}
          </MantineProvider>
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
      mt={120}
      title={translate(notFound ? "errors.notFound" : "errors.unexpected")}
    />
  );
}

import "@mantine/core/styles.css";
import "@mantine/code-highlight/styles.css";
import "@mantine/nprogress/styles.css";
import "@mantine/notifications/styles.css";
import {
  ColorSchemeScript,
  EmptyState,
  MantineProvider,
  mantineHtmlProps,
} from "@mantine/core";
import { Notifications } from "@mantine/notifications";
import type { ReactNode } from "react";
import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useRouteLoaderData,
} from "react-router";
import { IntlProvider, useTranslations } from "use-intl";
import { locale, messages, timeZone } from "@/i18n/config";
import { PageLoadingBar } from "./_components/navigation-progress";
import { SessionGuard } from "./_components/session-guard";
import { chosenTheme } from "./_helpers/themes/cookie";
import { findTheme } from "./_helpers/themes/definitions";
import { mantineThemeFor } from "./_helpers/themes/mantine";
import type { Route } from "./+types/root";

const appName = messages.app.name;

export async function loader({ request }: Route.LoaderArgs) {
  return { theme: (await chosenTheme(request)).name };
}

export function Layout({ children }: { children: ReactNode }) {
  // Absent when the root's own loader failed: the default theme then.
  const chosen = useRouteLoaderData<typeof loader>("root")?.theme;
  const { theme, cssVariablesResolver } = mantineThemeFor(findTheme(chosen));
  return (
    <html lang={locale} {...mantineHtmlProps}>
      <head>
        <meta charSet="utf-8" />
        <meta
          name="viewport"
          // Under the home indicator of a phone too: what sits at the bottom
          // keeps clear of it by the safe area.
          content="width=device-width, initial-scale=1, viewport-fit=cover"
        />
        <link rel="icon" href="/favicon.ico" sizes="48x48" />
        <link rel="icon" href="/icon.svg" type="image/svg+xml" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <link
          rel="manifest"
          href="/manifest.webmanifest"
          // Asked for with the login's cookies: without them the service in
          // front of the app answers with its login page.
          crossOrigin="use-credentials"
        />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content={appName} />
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
            <SessionGuard />
            <Notifications position="bottom-center" />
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

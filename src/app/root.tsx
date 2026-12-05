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
import { currentAppearance } from "@/app/_helpers/appearance";
import { appName, defaultPlace, messagesOf } from "@/i18n/config";
import { currentPlace } from "@/i18n/translate";
import { getPrisma } from "@/prisma/client";
import { readSettings } from "@/queries/setting";
import { PageLoadingBar } from "./_components/navigation-progress";
import { SessionGuard } from "./_components/session-guard";
import { findFont } from "./_helpers/fonts/definitions";
import { findTheme } from "./_helpers/themes/definitions";
import { mantineThemeFor } from "./_helpers/themes/mantine";
import type { Route } from "./+types/root";

export async function loader() {
  // Known with the page, so that the server draws it in the chosen theme and
  // font from its first byte: nothing is redrawn once it is shown.
  const { theme, font } =
    currentAppearance() ?? (await readSettings(getPrisma()));
  return { theme, font, place: currentPlace() };
}

export function Layout({ children }: { children: ReactNode }) {
  // Absent when the root's own loader failed: the default theme then.
  const chosen = useRouteLoaderData<typeof loader>("root");
  const { theme, cssVariablesResolver } = mantineThemeFor(
    findTheme(chosen?.theme),
  );
  const font = findFont(chosen?.font);
  const { locale, timeZone } = chosen?.place ?? defaultPlace;
  return (
    <html lang={locale} data-time-zone={timeZone} {...mantineHtmlProps}>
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
        {font.stylesheets.map((href) => (
          <link key={href} rel="stylesheet" href={href} />
        ))}
      </head>
      <body>
        <IntlProvider
          locale={locale}
          messages={messagesOf(locale)}
          timeZone={timeZone}
        >
          <MantineProvider
            theme={{ ...theme, fontFamily: font.family }}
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

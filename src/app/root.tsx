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
import { chosenTheme } from "./_helpers/themes/cookie";
import { findTheme } from "./_helpers/themes/definitions";
import { mantineThemeFor } from "./_helpers/themes/mantine";
import type { Route } from "./+types/root";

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

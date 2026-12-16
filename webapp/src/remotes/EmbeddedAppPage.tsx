// Copyright (c) 2026 WSO2 LLC. (https://www.wso2.com).
//
// WSO2 LLC. licenses this file to you under the Apache License,
// Version 2.0 (the "License"); you may not use this file except
// in compliance with the License.
// You may obtain a copy of the License at
//
// http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing,
// software distributed under the License is distributed on an
// "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
// KIND, either express or implied.  See the License for the
// specific language governing permissions and limitations
// under the License.

import {
  createElement,
  Suspense,
  useLayoutEffect,
  useMemo,
  useState,
  type ComponentType,
  type LazyExoticComponent,
} from "react";
import { useNavigate } from "react-router";
import { useAsgardeo } from "@asgardeo/react";
import { Alert, Box, Button, CircularProgress, Link } from "@wso2/oxygen-ui";
import { exchangeTokens, type ExchangedTokens, type TokenExchangeRequest } from "@api/tokenExchange";
import { connectedEmbeddedApps, type EmbeddedAppConfig } from "@config/microfrontends";
import { THEME_LIBRARY_NAMES } from "@config/themeConfig";
import { useThemePreference } from "@context/theme/ThemePreferenceContext";
import WaffleOverlay from "@components/waffle/WaffleOverlay";
import { remoteComponent } from "./remoteComponent";
import RemoteBoundary from "./RemoteBoundary";
import { allowedTokenRequest } from "./tokenRequest";
import { exitPath } from "./exitPath";
import { appMoved, useFollowHostMoves } from "./routerSync";
import {
  createPublisher,
  embeddedApp,
  type EmbeddedPublisher,
  type EmbeddedMenuItem,
  type EmbeddedNavItem,
  type EmbeddedSearchResults,
  type EmbeddedView,
} from "./embeddedApp";

/** Shown in a loaded app as the name of the app it runs inside. */
const HOST_NAME = "One App";


// What a microfrontend's exposed "App" accepts: its base path and this app as
// its host, the contract in CLAUDE.md ("Adding a microfrontend"). Each app
// declares the same shape in its own code, since the two are built separately.
interface RemoteAppProps {
  basename: string;
  host: {
    name: string;
    onExit: () => void;
    onToggleAppSwitcher: (anchor: HTMLElement) => void;
    appSwitcherOpen: boolean;
    /** Tokens for the app's own client id, exchanged from this app's own. */
    getTokens: (request: TokenExchangeRequest) => Promise<ExchangedTokens>;
    /** This app's top bar and side menu, which the app fills instead of drawing its own. */
    shell: {
      subscribe: (listener: () => void) => () => void;
      getSnapshot: () => EmbeddedView;
      setNav: (items: EmbeddedNavItem[] | null) => void;
      setSearchResults: (results: EmbeddedSearchResults | null) => void;
      setPageTitle: (title: string | null) => void;
      setAccountMenu: (items: EmbeddedMenuItem[] | null) => void;
      locationChanged: () => void;
    };
  };
}

/**
 * The shell handed to one mount of an app: reading goes to the shared store,
 * reporting through this mount's own publisher, which is retired when the
 * page closes (see createPublisher). Made once per mount, so the app's
 * subscriptions are not redone on every render.
 */
function createShell(publisher: EmbeddedPublisher): RemoteAppProps["host"]["shell"] {
  return {
    subscribe: embeddedApp.subscribe,
    getSnapshot: () => embeddedApp.getState().view,
    setNav: publisher.setNav,
    setSearchResults: publisher.setSearchResults,
    setPageTitle: publisher.setPageTitle,
    setAccountMenu: publisher.setAccountMenu,
    // The app moved: this app's router follows, and with it the top bar, rail and pin button.
    locationChanged: () => appMoved(),
  };
}

// One lazy component per connected app, made once at load, so a revisit does
// not load it again. Nothing is fetched until it first renders.
const REMOTES: ReadonlyMap<string, LazyExoticComponent<ComponentType<RemoteAppProps>>> = new Map(
  connectedEmbeddedApps.map((app) => [
    app.id,
    // A build exports `hostShellVersion` when it can fill this app's top bar and
    // side menu; an older one draws its own and is given the whole page.
    remoteComponent<RemoteAppProps>(app.id, app.remoteEntryUrl, "App", (module) =>
      embeddedApp.setMode(app.id, Number(module.hostShellVersion) >= 1 ? "shell" : "full-page"),
    ),
  ]),
);

/**
 * The page for an app loaded from its own deployment (an entry of
 * EMBEDDED_APPS). It shares this app's sign-in, so it shows no login of its own.
 */
export default function EmbeddedAppPage({ app }: { app: EmbeddedAppConfig }) {
  const navigate = useNavigate();
  const { getAccessToken } = useAsgardeo();
  const [appSwitcherAnchor, setAppSwitcherAnchor] = useState<HTMLElement | null>(null);
  // This mount's own way of reporting to the shell, retired when the page closes.
  const [publisher] = useState(createPublisher);
  const [shell] = useState(() => createShell(publisher));
  // Whose entries the top bar, rail and account menu show while this page is open.
  useLayoutEffect(() => {
    publisher.revive();
    embeddedApp.setActiveApp(app.id);
    return () => {
      publisher.retire();
      embeddedApp.setActiveApp(null);
    };
  }, [app.id, publisher]);
  // The app draws with this app's theme: both set the page's colours, so they
  // must agree. A layout effect, so a theme switch reaches it before the next paint.
  const { themeKey } = useThemePreference();
  useLayoutEffect(() => embeddedApp.setThemeName(THEME_LIBRARY_NAMES[themeKey]), [themeKey]);
  // This app moved within the app's path: the app's own router follows (see routerSync).
  useFollowHostMoves();
  const host = useMemo(
    () => ({
      name: HOST_NAME,
      onExit: () => navigate(exitPath(app)),
      onToggleAppSwitcher: (anchor: HTMLElement) =>
        setAppSwitcherAnchor((current) => (current ? null : anchor)),
      appSwitcherOpen: Boolean(appSwitcherAnchor),
      // The app's backend only accepts a token issued to the app, so it is given
      // one exchanged from this app's own. The app names its own client id, from
      // the config its deployment serves; the scopes are checked against its
      // entry first (see allowedTokenRequest). This does not hide this app's own
      // token from it: it runs in this page and shares the sign-in session. What
      // the exchange guarantees is on the other side: a backend is only ever
      // sent a token issued for it.
      getTokens: async (request: TokenExchangeRequest) =>
        exchangeTokens(allowedTokenRequest(request, app), getAccessToken),
      shell,
    }),
    [app, navigate, getAccessToken, appSwitcherAnchor, shell],
  );
  const backLink = (
    <Button size="small" color="inherit" onClick={() => navigate(exitPath(app))}>
      Back to {HOST_NAME}
    </Button>
  );
  // Looked up, not made, during render: every app's component exists from load (REMOTES).
  const remote = REMOTES.get(app.id);
  if (!remote) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="info" action={backLink}>
          {app.label} is not connected: its remoteEntry.js address is not set.
        </Alert>
      </Box>
    );
  }
  return (
    <RemoteBoundary
      // A failed app can no longer report, and what it already handed over (account
      // entries, an unanswered search) would point into the broken page.
      onError={() => {
        publisher.retire();
        embeddedApp.clearHandedOver();
      }}
      // The reason stays out of the page: it names files and addresses of
      // another deployment. RemoteBoundary writes it to the console.
      fallback={() => (
        <Box sx={{ p: 3 }}>
          <Alert severity="error" action={backLink}>
            {app.label} could not be loaded. Try again in a moment.
            {app.fallbackUrl && (
              <>
                {" "}
                <Link href={app.fallbackUrl} target="_blank" rel="noopener noreferrer">
                  Open {app.label} in a new tab
                </Link>
              </>
            )}
          </Alert>
        </Box>
      )}
    >
      <Suspense
        fallback={
          <Box sx={{ display: "flex", justifyContent: "center", p: 6 }}>
            <CircularProgress />
          </Box>
        }
      >
        {createElement(remote, { basename: app.basePath, host })}
        {appSwitcherAnchor && (
          <WaffleOverlay anchorEl={appSwitcherAnchor} onClose={() => setAppSwitcherAnchor(null)} />
        )}
      </Suspense>
    </RemoteBoundary>
  );
}

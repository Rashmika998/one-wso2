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

import { createElement, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentType, type LazyExoticComponent } from "react";
import { useLocation, useNavigate } from "react-router";
import { useAsgardeo } from "@asgardeo/react";
import { Alert, Box, Button, CircularProgress, Link } from "@wso2/oxygen-ui";
import { exchangeTokens, type ExchangedTokens, type TokenExchangeRequest } from "@api/tokenExchange";
import { connectedEmbeddedApps, type EmbeddedAppConfig } from "@config/microfrontends";
import { landingPath, landingPathFor } from "@config/landingConfig";
import { THEME_LIBRARY_NAMES } from "@config/themeConfig";
import { useThemePreference } from "@context/theme/ThemePreferenceContext";
import WaffleOverlay from "@components/waffle/WaffleOverlay";
import { remoteComponent } from "./remoteComponent";
import RemoteBoundary from "./RemoteBoundary";
import { allowedTokenRequest } from "./tokenRequest";
import {
  embeddedApp,
  type EmbeddedMenuItem,
  type EmbeddedNavItem,
  type EmbeddedSearchResults,
  type EmbeddedView,
} from "./embeddedApp";

/** Shown in a loaded app as the name of the app it runs inside. */
const HOST_NAME = "One App";

/**
 * Where "Back to One App" goes: the person's landing page, unless that is the
 * loaded app itself, in which case the link would lead straight back to it.
 */
function exitPath(app: EmbeddedAppConfig): string {
  const landing = landingPath();
  const isApp = landing === app.basePath || landing.startsWith(`${app.basePath}/`);
  return isApp ? landingPathFor(undefined) : landing;
}

// What a microfrontend's exposed "App" accepts: the contract in CLAUDE.md
// ("Adding a microfrontend"), kept in step by hand with the CSM portal's
// RemoteEntry.tsx and HostContext.ts, since the two are built separately.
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
 * The two routers write to one browser history but each only hears its own
 * writes. A popstate is what both listen for, so either side announces a move
 * by dispatching one, and the other reads the new address as it would after
 * Back.
 *
 * `appAddress` is the address the loaded app last announced: when this app's
 * router lands there, the app is already on it and is not told again. An
 * address, not a "the app moved" flag: a flag could be left set when this
 * app's router had already followed, and then swallowed the next move made
 * here (a rail row needing a second click).
 */
let appAddress: string | null = null;
function currentAddress(): string {
  return window.location.pathname + window.location.search + window.location.hash;
}
function announceMove(): void {
  window.dispatchEvent(new PopStateEvent("popstate", { state: window.history.state }));
}

// The same object for every render, so the app's subscriptions are not redone.
const shell: RemoteAppProps["host"]["shell"] = {
  subscribe: embeddedApp.subscribe,
  getSnapshot: () => embeddedApp.getState().view,
  setNav: embeddedApp.setNav,
  setSearchResults: embeddedApp.setSearch,
  setPageTitle: embeddedApp.setPageTitle,
  setAccountMenu: embeddedApp.setAccountMenu,
  // The app moved: this app's router follows, and with it the top bar, rail and pin button.
  locationChanged: () => {
    appAddress = currentAddress();
    announceMove();
  },
};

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
 * An app loaded from its own deployment (an entry of EMBEDDED_APPS), inside
 * this app's top bar and side menu (a build that predates that takes the whole
 * page, with its own header and a link back here). It shares this app's
 * sign-in, so it shows no login of its own.
 */
export default function EmbeddedAppPage({ app }: { app: EmbeddedAppConfig }) {
  const navigate = useNavigate();
  const { getAccessToken } = useAsgardeo();
  const [appSwitcherAnchor, setAppSwitcherAnchor] = useState<HTMLElement | null>(null);
  // Whose entries the top bar, rail and account menu show while this page is open.
  useLayoutEffect(() => {
    embeddedApp.setActiveApp(app.id);
    return () => embeddedApp.setActiveApp(null);
  }, [app.id]);
  // The app draws with this app's theme: both set the page's colours, so they
  // must agree. A layout effect, so a theme switch reaches it before the next paint.
  const { themeKey } = useThemePreference();
  useLayoutEffect(() => embeddedApp.setThemeName(THEME_LIBRARY_NAMES[themeKey]), [themeKey]);
  // This app moved within the app's path (a rail row, a search result, a pin):
  // the app's own router follows. Not for a move the app itself announced.
  const location = useLocation();
  const lastKey = useRef(location.key);
  useEffect(() => {
    if (lastKey.current === location.key) return;
    lastKey.current = location.key;
    if (currentAddress() === appAddress) return;
    appAddress = null;
    announceMove();
  }, [location.key]);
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
    [app, navigate, getAccessToken, appSwitcherAnchor],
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

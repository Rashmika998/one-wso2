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

// ── Microfrontends ───────────────────────────────────────────────────────────
//
// Apps whose frontend is deployed on its own and loaded into this app at
// runtime (Module Federation). Each one is a single entry here plus the address
// of its remoteEntry.js in config.js; everything else (the route, the top bar,
// the rail, search, pins, the account menu, token exchange) is generic. See
// "Adding a microfrontend" in CLAUDE.md at the repository root.
//
// Reads window.config itself rather than importing apiConfig, so the shell's
// pieces (top bar, rail, layout) can use it without pulling in every backend
// address.

/** One app loaded inside this one from its own deployment. */
export interface EmbeddedAppConfig {
  /**
   * The remote's name, which its build declares (`federation({ name })`), and
   * its id in `@constants/otherApps`, whose entry places it in a perspective.
   */
  id: string;
  /** Its name, as the rail, pins and the account menu show it ("CSM Portal"). */
  label: string;
  /** A short name for the search box's chip and results heading ("CSM"). */
  shortLabel: string;
  /** Where it is mounted here; it builds its own links underneath. */
  basePath: string;
  /** The perspective whose rail lists it (its `@constants/otherApps` entry's). */
  perspective: string;
  /** Its remoteEntry.js, from config.js; empty when it is not connected. */
  remoteEntryUrl: string;
  /** Scopes a token exchanged for it may carry. It can ask for fewer, never more. */
  exchangeScopes: readonly string[];
  /** Its own address, offered when it cannot be loaded; empty for none. */
  fallbackUrl: string;
}

/**
 * Each app's remoteEntry.js, by id, from `ONE_WSO2_MICROFRONTENDS`. CSM's older
 * key, `ONE_WSO2_CSM_REMOTE_ENTRY_URL`, is still read when the map has no CSM.
 */
const microfrontendUrls: Readonly<Record<string, string>> = {
  csm: window.config?.ONE_WSO2_CSM_REMOTE_ENTRY_URL ?? "",
  ...(window.config?.ONE_WSO2_MICROFRONTENDS ?? {}),
};

/** Every app that can be loaded inside this one, connected or not. Add new ones here. */
export const EMBEDDED_APPS: readonly EmbeddedAppConfig[] = [
  {
    id: "csm",
    label: "CSM Portal",
    shortLabel: "CSM",
    basePath: "/csm",
    perspective: "customer-success",
    remoteEntryUrl: microfrontendUrls.csm ?? "",
    exchangeScopes: ["openid", "email", "groups", "profile", "roles"],
    fallbackUrl: window.config?.ONE_WSO2_CSM_URL ?? "",
  },
];

/** The apps whose remoteEntry.js is configured. */
export const connectedEmbeddedApps: readonly EmbeddedAppConfig[] = EMBEDDED_APPS.filter((app) =>
  Boolean(app.remoteEntryUrl),
);

/** True when `path` is `base` or a page under it (`/csm` and `/csm/cases`, not `/csmx`). */
export function isAtOrUnderPath(path: string, base: string): boolean {
  return path === base || path.startsWith(`${base}/`);
}

/** The app mounted at or above this path, connected or not, if any. */
export function embeddedAppForPath(pathname: string): EmbeddedAppConfig | undefined {
  return EMBEDDED_APPS.find((app) => isAtOrUnderPath(pathname, app.basePath));
}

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

import { useSyncExternalStore, type ComponentType } from "react";

// What a microfrontend (an app loaded from its own deployment, see EMBEDDED_APPS
// in apiConfig.ts) hands this app while it runs inside this app's top bar and
// side menu. One app's page is open at a time; `activeAppId` says whose the
// live entries are. The types are this app's side of the `HostShell` contract
// described in CLAUDE.md, kept in step by hand with the CSM portal's
// HostContext.ts, since the two are built separately.

/** An icon One App can draw; both apps use the same icon library. */
export type EmbeddedIcon = ComponentType<{ size?: number | string }>;

/** One top-level section of an app's menu. `path` is inside the app, without its base path. */
export interface EmbeddedNavItem {
  id: string;
  label: string;
  path: string;
  icon?: EmbeddedIcon;
  preview?: boolean;
}

export type EmbeddedSearchResultKind =
  | "case"
  | "incident"
  | "change_request"
  | "problem"
  | "conversation"
  | "pinned"
  | "recent"
  | "page";

/** One result of an app's own search. `path` is inside the app, without its base path. */
export interface EmbeddedSearchResult {
  key: string;
  kind: EmbeddedSearchResultKind;
  label: string;
  sublabel?: string;
  path: string;
}

export interface EmbeddedSearchResults {
  query: string;
  loading: boolean;
  results: EmbeddedSearchResult[];
}

/** An entry an app adds to this app's account menu. */
export interface EmbeddedMenuItem {
  id: string;
  label: string;
  icon?: EmbeddedIcon;
  onSelect: () => void;
}

/** What this app shows the open app: where to draw its buttons, what is typed in the search box, and the theme. */
export interface EmbeddedView {
  actionsSlot: HTMLElement | null;
  searchQuery: string;
  /** This app's theme as Oxygen UI exports it ("AcrylicOrangeTheme"); the open app draws with the same. */
  themeName?: string;
}

/**
 * How an app is laid out at its path: inside this app's top bar and side menu
 * ("shell"), or on the whole page with its own header and sidebar ("full-page",
 * for a build that does not export `hostShellVersion`). "unknown" until the
 * app's code has loaded; this app draws its shell meanwhile.
 */
export type EmbedMode = "unknown" | "shell" | "full-page";

export interface EmbeddedState {
  /** The app whose page is open, which the live entries below belong to; null when none is. */
  activeAppId: string | null;
  /** Each app's layout, by id, once its code has loaded. */
  modes: Readonly<Record<string, EmbedMode>>;
  /** The open app's menu for this user, while it runs. */
  nav: EmbeddedNavItem[] | null;
  /**
   * Each app's menu as listed before it is opened (its "Nav" module), by id:
   * every section its deployment offers, whatever the user's role.
   */
  defaultNavs: Readonly<Record<string, EmbeddedNavItem[]>>;
  search: EmbeddedSearchResults | null;
  /**
   * Whether the open app answers searches. Set the first time it hands over
   * results; an app that never does gets this app's own search, with no chip.
   */
  searchable: boolean;
  pageTitle: string | null;
  accountMenu: EmbeddedMenuItem[] | null;
  view: EmbeddedView;
}

let state: EmbeddedState = {
  activeAppId: null,
  modes: {},
  nav: null,
  defaultNavs: {},
  search: null,
  searchable: false,
  pageTitle: null,
  accountMenu: null,
  view: { actionsSlot: null, searchQuery: "" },
};
const listeners = new Set<() => void>();

function update(patch: Partial<EmbeddedState>): void {
  state = { ...state, ...patch };
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const embeddedApp = {
  getState: (): EmbeddedState => state,
  subscribe,
  setActiveApp: (activeAppId: string | null) => {
    // Whether search is answered is the app's own; the next app starts without it.
    if (state.activeAppId !== activeAppId) update({ activeAppId, searchable: false });
  },
  setMode: (appId: string, mode: EmbedMode) => {
    if (state.modes[appId] !== mode) update({ modes: { ...state.modes, [appId]: mode } });
  },
  setNav: (nav: EmbeddedNavItem[] | null) => update({ nav }),
  setDefaultNav: (appId: string, items: EmbeddedNavItem[]) =>
    update({ defaultNavs: { ...state.defaultNavs, [appId]: items } }),
  setSearch: (search: EmbeddedSearchResults | null) => update({ search, searchable: true }),
  setPageTitle: (pageTitle: string | null) => {
    if (state.pageTitle !== pageTitle) update({ pageTitle });
  },
  setAccountMenu: (accountMenu: EmbeddedMenuItem[] | null) => update({ accountMenu }),
  setActionsSlot: (actionsSlot: HTMLElement | null) => {
    if (state.view.actionsSlot !== actionsSlot) update({ view: { ...state.view, actionsSlot } });
  },
  setSearchQuery: (searchQuery: string) => {
    if (state.view.searchQuery !== searchQuery) update({ view: { ...state.view, searchQuery } });
  },
  setThemeName: (themeName: string) => {
    if (state.view.themeName !== themeName) update({ view: { ...state.view, themeName } });
  },
};

/** An app's menu as the rail should list it: live while it runs, else as its deployment lists it. */
export function menuFor(s: EmbeddedState, appId: string): EmbeddedNavItem[] | null {
  if (s.activeAppId === appId && s.nav) return s.nav;
  return s.defaultNavs[appId] ?? null;
}

/**
 * A piece of the embedded apps' state; re-renders only when that piece changes.
 * The selector must return a value already in the state, never a new object.
 */
export function useEmbeddedApp<T>(select: (s: EmbeddedState) => T): T {
  return useSyncExternalStore(subscribe, () => select(state));
}

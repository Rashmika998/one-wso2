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
// in microfrontends.ts) hands this app while it runs inside this app's top bar
// and side menu. One app's page is open at a time; `activeAppId` says whose the
// live entries are. These types define One WSO2's side of the embedded-app host
// contract described in CLAUDE.md ("Adding a microfrontend"). Each app declares
// the same shapes in its own code, since the two are built separately.

/** An icon One App can draw; both apps use the same icon library. */
export type EmbeddedIcon = ComponentType<{ size?: number | string }>;

/** One top-level section of an app's menu. `path` is inside the app, without its base path. */
export interface EmbeddedNavItem {
  /** Unique among the app's items; part of the rail row's id. */
  id: string;
  /** The row's text. */
  label: string;
  /** Where the row goes, inside the app: starts with `/`, without the base path. */
  path: string;
  /** Drawn beside the label; a plain icon is drawn when absent. */
  icon?: EmbeddedIcon;
  /** Marks the row as a preview feature. */
  preview?: boolean;
}

/** The kinds of result an app's search can return; each is listed with its own icon and heading. */
export const EMBEDDED_SEARCH_RESULT_KINDS = [
  "case",
  "incident",
  "change_request",
  "problem",
  "conversation",
  "pinned",
  "recent",
  "page",
] as const;
/** One of `EMBEDDED_SEARCH_RESULT_KINDS`. */
export type EmbeddedSearchResultKind = (typeof EMBEDDED_SEARCH_RESULT_KINDS)[number];

/** One result of an app's own search. `path` is inside the app, without its base path. */
export interface EmbeddedSearchResult {
  /** Unique among the results of one search. */
  key: string;
  /** Which kind of result this is. */
  kind: EmbeddedSearchResultKind;
  /** The result's title. */
  label: string;
  /** A second, smaller line under the title. */
  sublabel?: string;
  /** Where the result opens, inside the app: starts with `/`, without the base path. */
  path: string;
}

/** An app's answer to what is typed in the search box. */
export interface EmbeddedSearchResults {
  /** The text these results are for; ignored once the box holds something else. */
  query: string;
  /** True while the app is still searching. */
  loading: boolean;
  /** The results found so far. */
  results: EmbeddedSearchResult[];
}

/** An entry an app adds to this app's account menu. */
export interface EmbeddedMenuItem {
  /** Unique among the app's entries. */
  id: string;
  /** The entry's text. */
  label: string;
  /** Drawn beside the label; a plain icon is drawn when absent. */
  icon?: EmbeddedIcon;
  /** Called when the person picks the entry; the app draws any dialog itself. */
  onSelect: () => void;
}

/** What this app shows the open app: where to draw its buttons, what is typed in the search box, and the theme. */
export interface EmbeddedView {
  /** The place in the top bar where the app draws its own buttons (with a portal); null when there is none. */
  actionsSlot: HTMLElement | null;
  /** What is typed in the search box. */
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

/** Everything the embedded apps hand this app, and what this app shows them. */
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
  /** The open app's results for what is typed in the search box. */
  search: EmbeddedSearchResults | null;
  /**
   * Whether the open app answers searches. Set the first time it hands over
   * results; an app that never does gets this app's own search, with no chip.
   */
  searchable: boolean;
  /**
   * Whether the open app's live menu was malformed. The app then keeps its
   * single rail row, rather than falling back to the menu listed before it was
   * opened, which may differ from what it means to show.
   */
  navRejected: boolean;
  /** The open page's name, used when it is pinned. */
  pageTitle: string | null;
  /**
   * The address (path and query) the browser was at when `pageTitle` was set, so a
   * title is used only for the page it names: after a move, the old one describes
   * the last page until the app sends the new one.
   */
  pageTitleAddress: string | null;
  /** The entries the open app adds to the account menu. */
  accountMenu: EmbeddedMenuItem[] | null;
  /** What this app shows the open app. */
  view: EmbeddedView;
}

// ── Checking what an app hands over ─────────────────────────────────────────
//
// The app is code from another deployment, and the rail, the search dropdown
// and the account menu render what it sends outside any page error boundary.
// A malformed entry would take the whole shell down with it, so nothing is
// stored without being checked: a menu with any bad item is dropped (the app
// keeps its single rail row), and bad search results or menu entries are left
// out one by one.

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

const FORWARD_REF = Symbol.for("react.forward_ref");
const MEMO = Symbol.for("react.memo");

/**
 * A component React can render: a function (or class); a forwardRef with its
 * render function; or a memo wrapping any of these, followed down the chain.
 * Any other object, `{}` or a memo with nothing inside, would throw when drawn.
 */
function isComponent(value: unknown, depth = 0): boolean {
  if (typeof value === "function") return true;
  if (!isRecord(value) || depth > 8) return false;
  if (value.$$typeof === FORWARD_REF) return typeof value.render === "function";
  if (value.$$typeof === MEMO) return isComponent(value.type, depth + 1);
  return false;
}

function isIconOrAbsent(value: unknown): boolean {
  return value === undefined || isComponent(value);
}

/** A path inside the app: a string that starts with `/`, so the link built from it is not broken. */
function isAppPath(value: unknown): value is string {
  return typeof value === "string" && value.startsWith("/");
}

function isNavItem(value: unknown): value is EmbeddedNavItem {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.label === "string" &&
    isAppPath(value.path) &&
    isIconOrAbsent(value.icon)
  );
}

/**
 * An app's menu, when every item is well formed; otherwise null, so the app
 * keeps its single rail row rather than a menu with holes in it.
 */
export function validNavItems(value: unknown): EmbeddedNavItem[] | null {
  if (!Array.isArray(value) || !value.every(isNavItem)) return null;
  return value;
}

function isSearchResult(value: unknown): value is EmbeddedSearchResult {
  return (
    isRecord(value) &&
    typeof value.key === "string" &&
    typeof value.label === "string" &&
    isAppPath(value.path) &&
    (value.sublabel === undefined || typeof value.sublabel === "string") &&
    (EMBEDDED_SEARCH_RESULT_KINDS as readonly unknown[]).includes(value.kind)
  );
}

/** The well-formed part of an app's search results, or null when there is no usable answer. */
export function validSearchResults(value: unknown): EmbeddedSearchResults | null {
  if (!isRecord(value) || typeof value.query !== "string" || !Array.isArray(value.results)) return null;
  return { query: value.query, loading: value.loading === true, results: value.results.filter(isSearchResult) };
}

function isMenuItem(value: unknown): value is EmbeddedMenuItem {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.label === "string" &&
    typeof value.onSelect === "function" &&
    isIconOrAbsent(value.icon)
  );
}

/** The well-formed account-menu entries, or null when there are none. */
export function validMenuItems(value: unknown): EmbeddedMenuItem[] | null {
  if (!Array.isArray(value)) return null;
  const items = value.filter(isMenuItem);
  return items.length > 0 ? items : null;
}

/** The fields the open app fills in, as they are when it has handed over nothing. */
const NOTHING_HANDED_OVER = {
  nav: null,
  navRejected: false,
  search: null,
  searchable: false,
  pageTitle: null,
  pageTitleAddress: null,
  accountMenu: null,
} satisfies Partial<EmbeddedState>;

let state: EmbeddedState = {
  activeAppId: null,
  modes: {},
  nav: null,
  defaultNavs: {},
  search: null,
  searchable: false,
  navRejected: false,
  pageTitle: null,
  pageTitleAddress: null,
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

/** The store the embedded apps report to and the rail, top bar and account menu read from. */
export const embeddedApp = {
  /** The current state. */
  getState: (): EmbeddedState => state,
  /** Calls `listener` after every change; returns how to stop. */
  subscribe,
  /**
   * Marks whose page is open. Opening keeps what the app has already handed
   * over: a cached app registers in its own effects, which run before this
   * page's, so clearing on open would drop them. Closing (null), or a switch
   * straight to another app, clears everything the app handed over, so nothing
   * outlives it even when its own cleanup does not run (an account-menu entry
   * pointing into an unmounted app, say). Late reports from a closed app are
   * kept out by its publisher being retired (see createPublisher).
   */
  setActiveApp: (activeAppId: string | null) => {
    if (state.activeAppId === activeAppId) return;
    if (activeAppId !== null && state.activeAppId === null) {
      update({ activeAppId });
      return;
    }
    update({ activeAppId, ...NOTHING_HANDED_OVER });
  },
  /** Takes back everything the open app handed over, keeping its page open (it has failed). */
  clearHandedOver: () => update(NOTHING_HANDED_OVER),
  /** Records how an app is laid out, once its code has loaded. */
  setMode: (appId: string, mode: EmbedMode) => {
    if (state.modes[appId] !== mode) update({ modes: { ...state.modes, [appId]: mode } });
  },
  /** Stores the open app's live menu; null means none yet, and a malformed menu is rejected. */
  setNav: (nav: EmbeddedNavItem[] | null) => {
    const valid = nav === null ? null : validNavItems(nav);
    // null is "no menu (yet)"; a malformed one is remembered as rejected.
    update({ nav: valid, navRejected: nav !== null && valid === null });
  },
  /** Stores an app's menu as listed before it is opened; ignored when malformed. */
  setDefaultNav: (appId: string, items: unknown) => {
    const valid = validNavItems(items);
    if (valid) update({ defaultNavs: { ...state.defaultNavs, [appId]: valid } });
  },
  /** Stores the open app's search results; any call, even null, marks the app as answering searches. */
  setSearch: (search: EmbeddedSearchResults | null) => update({ search: validSearchResults(search), searchable: true }),
  /** Sets the open page's name. */
  setPageTitle: (pageTitle: string | null) => {
    // The app's own router has already moved when it sends the title, so the browser's address is the page it names.
    const pageTitleAddress = pageTitle === null ? null : window.location.pathname + window.location.search;
    if (state.pageTitle !== pageTitle || state.pageTitleAddress !== pageTitleAddress) {
      update({ pageTitle, pageTitleAddress });
    }
  },
  /** Sets the entries the open app adds to the account menu; malformed ones are left out. */
  setAccountMenu: (accountMenu: EmbeddedMenuItem[] | null) => update({ accountMenu: validMenuItems(accountMenu) }),
  /** Sets the top-bar element the open app draws its buttons into. */
  setActionsSlot: (actionsSlot: HTMLElement | null) => {
    if (state.view.actionsSlot !== actionsSlot) update({ view: { ...state.view, actionsSlot } });
  },
  /** Sets what is typed in the search box. */
  setSearchQuery: (searchQuery: string) => {
    if (state.view.searchQuery !== searchQuery) update({ view: { ...state.view, searchQuery } });
  },
  /** Sets this app's theme, by its Oxygen UI export name. */
  setThemeName: (themeName: string) => {
    if (state.view.themeName !== themeName) update({ view: { ...state.view, themeName } });
  },
};

/** What a mounted app is handed to report through; see createPublisher. */
export interface EmbeddedPublisher {
  /** Sets the open app's live menu; see `embeddedApp.setNav`. */
  setNav: (items: EmbeddedNavItem[] | null) => void;
  /** Sets the app's search results; the first call, even null, marks the app as searchable. */
  setSearchResults: (results: EmbeddedSearchResults | null) => void;
  /** Sets the open page's name. */
  setPageTitle: (title: string | null) => void;
  /** Sets the entries the app adds to the account menu. */
  setAccountMenu: (items: EmbeddedMenuItem[] | null) => void;
  /** Called when the app's page opens (again, in development's double mount). */
  revive: () => void;
  /** Called when the app's page closes: from then on every call is ignored. */
  retire: () => void;
}

/**
 * One mount's way of reporting to the shell. Each time an app's page opens it
 * gets a new one, and the old one is retired when that page closes, so work
 * from an earlier mount that finishes late (a search answering after a
 * revisit, say) cannot overwrite the current mount's entries, or, once a
 * second app is registered, another app's.
 */
export function createPublisher(): EmbeddedPublisher {
  let retired = false;
  const live =
    <A extends unknown[]>(fn: (...args: A) => void) =>
    (...args: A) => {
      if (!retired) fn(...args);
    };
  return {
    setNav: live(embeddedApp.setNav),
    setSearchResults: live(embeddedApp.setSearch),
    setPageTitle: live(embeddedApp.setPageTitle),
    setAccountMenu: live(embeddedApp.setAccountMenu),
    revive: () => {
      retired = false;
    },
    retire: () => {
      retired = true;
    },
  };
}

/** An app's menu as the rail should list it: live while it runs, else as its deployment lists it. */
export function menuFor(
  s: Pick<EmbeddedState, "activeAppId" | "nav" | "navRejected" | "defaultNavs">,
  appId: string,
): EmbeddedNavItem[] | null {
  if (s.activeAppId === appId) {
    if (s.navRejected) return null;
    if (s.nav) return s.nav;
  }
  return s.defaultNavs[appId] ?? null;
}

/**
 * A piece of the embedded apps' state; re-renders only when that piece changes.
 * The selector must return a value already in the state, never a new object.
 */
export function useEmbeddedApp<T>(select: (s: EmbeddedState) => T): T {
  return useSyncExternalStore(subscribe, () => select(state));
}

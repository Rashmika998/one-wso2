# One WSO2 (One App)

## Adding a microfrontend

A microfrontend is an app whose frontend is built and deployed on its own and
loaded into One App at runtime with Module Federation. One App keeps its own
top bar and side rail around it; the app fills the content area and hands One
App its menu, search results, page titles and account-menu entries. Its backend
gets a token issued for the app's own client, exchanged from One App's token.

The CSM portal is the first one. One App's side is
`webapp/src/config/microfrontends.ts` (the registry) and `webapp/src/remotes/`
(the page, the shared store, token exchange and the early menu).

### In One App: one entry and one config key

1. **Add an entry to `EMBEDDED_APPS`** in `webapp/src/config/microfrontends.ts`:

   | Field | Meaning |
   |---|---|
   | `id` | The remote's name, as its build declares it (`federation({ name })`). Also its id in `OTHER_APPS`. |
   | `label` | Its name in the rail, pins and the account menu ("CSM Portal"). |
   | `shortLabel` | The search box chip and results heading ("CSM"). |
   | `basePath` | Where it is mounted ("/csm"). The app routes everything under it. |
   | `perspective` | The perspective whose rail lists it. Must match its `OTHER_APPS` entry. |
   | `remoteEntryUrl` | Read from `ONE_WSO2_MICROFRONTENDS[id]` (step 3). |
   | `exchangeScopes` | The most a token exchanged for it may carry. It can ask for fewer. |
   | `fallbackUrl` | Its own address, offered if it cannot be loaded. Empty for none. |

2. **Add it to `OTHER_APPS`** in `webapp/src/constants/otherApps.ts` with the
   same `id` and `perspective`, so it gets a row in that perspective's rail, its
   landing page and Ask Novera search. Once connected, the row routes to
   `basePath` and turns into a group of the app's own sections, and its Ask
   Novera entry opens the app here rather than in a new tab. Its row must be a
   top-level row of the perspective: the rail looks only at those, so an app
   placed inside a group gets no menu of its own.

3. **Configure it** in `config.js`:

   ```js
   ONE_WSO2_MICROFRONTENDS: {
     myapp: "https://myapp.example.com/remoteEntry.js",
   },
   ```

   Without an address, its path shows a "not connected" page and its rail row
   keeps linking out (or is hidden when it has no address at all).

Nothing else in One App changes: the route, layout, top bar, rail, search,
pins, account menu, theme and token exchange all read `EMBEDDED_APPS`.

### In the app: what One App expects

One App's side of the contract is defined by the types in
`webapp/src/remotes/embeddedApp.ts` and the props in `EmbeddedAppPage.tsx`. Each
app declares the same shapes in its own code, since the two are built
separately; change both together.

- **Build:** `@module-federation/vite` with `name` equal to the registry `id`,
  `filename: "remoteEntry.js"`, and `react`, `react-dom` and `@asgardeo/react`
  shared as singletons, so the app joins One App's React tree and sign-in session.
- **`exposes["./App"]`:** a module whose default export is a component taking
  `{ basename, host }`. It must also export `hostShellVersion = 1`. A build
  without it is treated as older and given the whole page with its own header.
- **`exposes["./Nav"]`** (optional): a default export
  `() => Promise<HostNavItem[]>` returning the app's top-level sections, so the
  rail can list them before the app is opened.
- **Config:** load the app's own `config.js` from its own origin with `import()`
  before anything reads `window.config`. Merge it under One App's keys, never
  over them.
- **When `host.shell` is present**, draw no header and no sidebar, and fill the
  height you are given (`100%`, not `100dvh`). Instead:
  - `setNav(items)`: the sections this user can open. Paths are inside the app.
  - `setSearchResults({ query, loading, results })`: results for
    `getSnapshot().searchQuery`, which is what is typed in One App's search box.
    Optional: One App shows the app's chip and "In …" results only after the
    app's first call, so an app with search calls `setSearchResults(null)` as
    soon as it mounts, and an app without search never calls it.
  - `setPageTitle(title)`: the current page's name, used when it is pinned.
  - `setAccountMenu(items)`: entries for One App's account menu. Render their
    dialogs inside the app.
  - `locationChanged()`: call on every route change (see the routers below).
  - Draw extra top-bar buttons into `getSnapshot().actionsSlot` with a portal.
  - Use `getSnapshot().themeName` (an Oxygen UI export name such as
    `"AcrylicOrangeTheme"`) as the theme.
  - Clear what you set (pass `null`) when you unmount.
- **Tokens:** call `host.getTokens({ clientId, scopes, rejectedToken })` for
  every backend call. The app names its own client id (from its own config);
  One App refuses scopes outside the entry's `exchangeScopes`. Pass the token a
  backend answered 401 to as `rejectedToken` so a fresh one is exchanged.

### Things that break if missed

- **Two routers.** The app keeps its own router, with `basename`. Both write to
  one browser history but neither hears the other, so each side announces a move
  with a `popstate` event (`locationChanged()` one way, `EmbeddedAppPage` the
  other). Test Back, Forward and clicking rail rows.
- **Theme.** Both apps' theme providers style the whole page. If the app keeps
  its own theme choice, One App's rail and top bar take the app's colours. Use
  the host's `themeName`.
- **Root-relative URLs.** Inside One App the page is One App's, so `/logo.svg` is
  fetched from One App's site. Build asset addresses from the app's own origin,
  for example `new URL(import.meta.url).origin`.
- **Global shortcuts.** Do not register ⌘K, or any other global key, while
  `host.shell` is present: One App's search owns it.
- **Browser storage** belongs to One App's origin while the app runs inside it,
  so the app's own `localStorage` (pins, preferences) is separate from what it
  saves when opened directly.
- **Hosting.** The app's host must send `Access-Control-Allow-Origin` for One
  App's origin on `remoteEntry.js`, `config.js` and `/assets/*`. One App's
  `Content-Security-Policy` must allow the app's origin in `script-src`, and in
  `style-src`, `img-src`, `font-src` and `connect-src` where those are set. Serve
  `remoteEntry.js` and `config.js` with `Cache-Control: no-cache`, or users keep
  the old version after a release.
- **Asgardeo.** The app's application needs the Token Exchange grant and One
  App's origin as an allowed origin. Its backend must allow One App's origin
  for CORS.
- **Direct access.** The app should still work at its own URL. CSM can redirect
  direct visits to One App (`CSM_PORTAL_DIRECT_ACCESS_ENABLED`,
  `CSM_PORTAL_HOST_APP_URL`) and be switched back on for disaster recovery.

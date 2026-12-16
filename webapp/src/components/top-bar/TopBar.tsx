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
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type JSX,
} from "react";
// @mui/material is already a direct dependency (see WaffleOverlay).
import ClickAwayListener from "@mui/material/ClickAwayListener";
import {
  alpha,
  Box,
  Chip,
  ColorSchemeToggle,
  Header,
  IconButton,
  InputBase,
  Tooltip,
  Typography,
  useTheme,
} from "@wso2/oxygen-ui";
import { GripIcon, SearchIcon, SparklesIcon, XIcon } from "@wso2/oxygen-ui-icons-react";
import BrandLockup, { BRAND_CLEAR_SPACE } from "./BrandLockup";
import { Link as RouterLink, useLocation, useNavigate } from "react-router";
import { landingPath } from "@config/landingConfig";
import PinnedTabs from "@features/pinned/components/PinnedTabs";
import PinThisPageButton from "@features/pinned/components/PinThisPageButton";
import StoreButton from "@features/swag-store/components/StoreButton";
import { usePinnedEntries } from "@features/pinned/usePinned";
import { useUserInfo } from "@api/useUserInfo";
import { capabilitiesFromPrivileges } from "@constants/appMenu";
import AskNoveraPalette from "@components/ask-novera/AskNoveraPalette";
import type { NoveraPageState } from "@features/novera/pages/NoveraPage";
import SearchSuggestions from "@components/ask-novera/SearchSuggestions";
import { embeddedAppForPath } from "@config/microfrontends";
import { embeddedApp, useEmbeddedApp } from "@/remotes/embeddedApp";
import {
  SUGGESTED_EMBEDDED_RESULTS,
  suggestionDomId,
  suggestionsFor,
  type Suggestion,
} from "@components/ask-novera/suggestionRows";
import { useSearchResults } from "@components/ask-novera/useSearchResults";
import ThemeSelect from "./ThemeSelect";
import UserProfileMenu from "./UserProfileMenu";

// The shortcut hint has to name a key the reader actually has: the handler
// below accepts Cmd *or* Ctrl, so a hardcoded "⌘K" misinforms every
// Windows and Linux user.
//
// `navigator.platform` is formally deprecated, and that is not a reason to
// replace it here: no engine intends to remove it (too much of the web reads
// it), while its stated successor `navigator.userAgentData` is unimplemented in
// Firefox and Safari and absent from TypeScript's DOM lib. A layered check
// would therefore fall through to this same call on two of three engines while
// costing an ambient type declaration. Read once — the platform cannot change
// at runtime. iPadOS reporting as Mac is correct rather than a bug: an iPad
// with a keyboard has a Cmd key.
const IS_APPLE_PLATFORM =
  typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

/** No "+" in either form, matching the badge's compact style. */
const SHORTCUT_HINT = IS_APPLE_PLATFORM ? "⌘K" : "Ctrl K";

interface TopBarProps {
  /** Receives the button element, so the launcher can hang off it. */
  onToggleWaffle: (anchor: HTMLElement) => void;
  /** Whether the launcher is currently showing, for aria-expanded. */
  waffleOpen: boolean;
}

// The persistent top bar, on Oxygen's compound `Header`, in the order the
// component expects: Toggle → Brand → (switcher/search) → Spacer → Actions.
//
// Oxygen supplies the bar's height, background, border, and brand-title
// typography, so nothing here sets those. The rail-width-matching `width: 260`
// the old hand-rolled bar used is gone with it — Oxygen's Sidebar is 250/64 and
// the header no longer needs to align to it.
export default function TopBar({
  onToggleWaffle,
  waffleOpen,
}: TopBarProps): JSX.Element {
  // Only the count matters here — the strip itself renders the entries.
  const hasPinned = usePinnedEntries().length > 0;
  const userInfo = useUserInfo();
  const userCaps = useMemo(
    () => capabilitiesFromPrivileges(userInfo.data?.privileges),
    [userInfo.data?.privileges],
  );
  const theme = useTheme();
  const location = useLocation();
  // On the results page the search bar shows the text it lists results for.
  const queryFor = (loc: { pathname: string; search: string }) =>
    loc.pathname === "/search" ? (new URLSearchParams(loc.search).get("q") ?? "") : "";
  const [searchQuery, setSearchQuery] = useState(() => queryFor(location));
  // Inside a loaded app (CSM, say) the search box searches that app first (its
  // results above One WSO2's), shown by a chip with the app's short name;
  // removing the chip searches every app as elsewhere. Back on after every
  // navigation, like the rest of the search state below.
  const embedded = embeddedAppForPath(location.pathname);
  const embedMode = useEmbeddedApp((s) => (embedded ? s.modes[embedded.id] : undefined));
  const inEmbeddedApp = Boolean(embedded) && embedMode !== "full-page";
  const embeddedName = embedded?.shortLabel ?? "";
  // Only an app that answers searches gets the chip; one without search leaves the box as it is everywhere else.
  const embeddedSearchable = useEmbeddedApp((s) => s.searchable);
  const offersEmbeddedSearch = inEmbeddedApp && embeddedSearchable;
  const [embeddedScoped, setEmbeddedScoped] = useState(true);
  const searchingEmbedded = offersEmbeddedSearch && embeddedScoped;
  // The rows change with the scope, so a highlighted row would now point at a different one.
  const changeEmbeddedScope = (scoped: boolean): void => {
    setEmbeddedScoped(scoped);
    setActiveIndex(-1);
  };
  // The element the app draws its own buttons into (a callback ref: it is told when the element appears and goes).
  const embeddedActionsRef = useCallback((el: HTMLElement | null) => embeddedApp.setActionsSlot(el), []);
  // The full-screen search, for phones only: there the search field is hidden
  // and there is no room for a dropdown under it.
  const [resultsOpen, setResultsOpen] = useState(false);
  // Suggestions as you type: a dropdown under the search field, over the page,
  // which stays where it is. activeIndex is the row ↑/↓ has highlighted (-1: none).
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const suggestionsId = useId();
  const navigate = useNavigate();
  // A finished search does not linger: every navigation (opening a result, the
  // One WSO2 logo, Back) closes the suggestions and empties the search bar,
  // except on the results page, whose search bar shows the text it lists results
  // for. Keyed on location.key, which changes on every navigation, even to the
  // same page (the logo clicked while already home). Set during render, not in an
  // effect, as React recommends for state derived from a prop or context change.
  const [searchLocationKey, setSearchLocationKey] = useState(location.key);
  if (searchLocationKey !== location.key) {
    setSearchLocationKey(location.key);
    setSearchQuery(queryFor(location));
    setEmbeddedScoped(true);
    setResultsOpen(false);
    setSuggestOpen(false);
    setActiveIndex(-1);
  }
  // Novera is a full page (/novera): the Novera button in the pill opens it,
  // and the search hands it a question in router state.
  const openNovera = (question?: string) => {
    // The question goes in router state, never in the URL (see NoveraPageState).
    if (question) navigate("/novera", { state: { q: question } satisfies NoveraPageState });
    else navigate("/novera");
  };

  // The dropdown's rows: the Best Match app, its first related screens, then
  // "Show all results" (the same search the results page runs).
  const results = useSearchResults(searchQuery, userCaps);
  // The app runs its own search for the text and hands the results back.
  useEffect(() => {
    embeddedApp.setSearchQuery(searchingEmbedded ? searchQuery.trim() : "");
  }, [searchingEmbedded, searchQuery]);
  useEffect(() => () => embeddedApp.setSearchQuery(""), []);
  const embeddedSearch = useEmbeddedApp((s) => s.search);
  const embeddedCurrent = searchingEmbedded && embeddedSearch?.query === searchQuery.trim() ? embeddedSearch : null;
  const embeddedLoading =
    searchingEmbedded && Boolean(searchQuery.trim()) && (!embeddedCurrent || embeddedCurrent.loading);
  const suggestions = useMemo<Suggestion[]>(() => {
    if (!results.trimmed) return [];
    const ownRows = suggestionsFor(results.primaryApp, results.subApps);
    const embeddedResults = (embeddedCurrent?.results ?? []).slice(0, SUGGESTED_EMBEDDED_RESULTS);
    const embeddedRows: Suggestion[] = embeddedResults.map((r) => ({
      id: `embedded-${r.key}`,
      entry: null,
      kind: "embedded",
      embedded: r,
    }));
    return [...embeddedRows, ...ownRows];
  }, [results.trimmed, results.primaryApp, results.subApps, embeddedCurrent]);
  // The app's answer can arrive after a row is highlighted, and its results go in
  // front of the others. The highlight follows the row it was on (by id), and goes
  // when that row is gone, so Enter never opens a row the person did not choose.
  const [seenRowIds, setSeenRowIds] = useState<string[]>([]);
  const rowIds = suggestions.map((s) => s.id);
  if (rowIds.length !== seenRowIds.length || rowIds.some((id, i) => id !== seenRowIds[i])) {
    setSeenRowIds(rowIds);
    setActiveIndex(rowIds.indexOf(seenRowIds[activeIndex] ?? ""));
  }
  const showSuggestions = suggestOpen && suggestions.length > 0;

  const closeSuggestions = (): void => {
    setSuggestOpen(false);
    setActiveIndex(-1);
  };
  // The results page, as Enter does with no row highlighted.
  const showAllResults = (): void => {
    const q = searchQuery.trim();
    if (!q) return;
    closeSuggestions();
    navigate(`/search?q=${encodeURIComponent(q)}`);
  };
  const pickSuggestion = (s: Suggestion): void => {
    if (s.kind === "embedded" && s.embedded && embedded) {
      closeSuggestions();
      navigate(`${embedded.basePath}${s.embedded.path}`);
      return;
    }
    if (s.kind === "novera") {
      closeSuggestions();
      openNovera(searchQuery.trim());
      return;
    }
    if (!s.entry) {
      showAllResults();
      return;
    }
    closeSuggestions();
    if (s.entry.isExternal) window.open(s.entry.href, "_blank", "noopener,noreferrer");
    else navigate(s.entry.href);
  };
  const [isFocused, setIsFocused] = useState(false);
  const [pillEl, setPillEl] = useState<HTMLElement | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handler = (e: KeyboardEvent): void => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        const input = inputRef.current;
        const isHidden =
          window.innerWidth < theme.breakpoints.values.sm ||
          !input ||
          (typeof input.checkVisibility === "function" && !input.checkVisibility());
        if (isHidden) {
          setResultsOpen(true);
        } else {
          input.focus();
        }
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [theme.breakpoints.values.sm]);

  // Enter: open the row ↑/↓ highlighted, or else the results page.
  const handleSearchSubmit = (e: FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    const highlighted = showSuggestions ? suggestions[activeIndex] : undefined;
    if (highlighted) pickSuggestion(highlighted);
    else showAllResults();
  };

  const handleClear = (): void => {
    setSearchQuery("");
    setResultsOpen(false);
    closeSuggestions();
    inputRef.current?.focus();
  };

  return (
    <Header>
      {/* The app launcher leads the bar; the rail collapses from the button at its own foot. */}
      <Tooltip title="Switch app">
        <IconButton
          onClick={(e) => onToggleWaffle(e.currentTarget)}
          aria-label="Switch app"
          data-tour="app-menu"
          aria-haspopup="dialog"
          aria-expanded={waffleOpen}
          // The same nine dots, at the same size, as Choreo Cloud's launcher.
          sx={{ flexShrink: 0, mr: 1 }}
        >
          <GripIcon size={24} />
        </IconButton>
      </Tooltip>

      <Header.Brand sx={{ flexShrink: 0, mr: BRAND_CLEAR_SPACE }}>
        {/* The lockup is the way home, as it is in every other product.
            Deliberately a real link rather than an onClick, so cmd-click and
            middle-click open a new tab the way a logo is expected to.
            `Header.Brand` is not polymorphic, so the link nests inside it and
            reproduces the flex row its children were relying on.

            It goes to the LANDING path, not a hardcoded /me: that honours the
            per-user setting on /settings, and still lands on Me for anyone who
            has not changed it. Sending someone to Me when they have chosen a
            different home would contradict their own preference.

            aria-label because the only text inside is "One" and the mark is
            hidden from assistive tech — on its own that is a thin name for a
            link. */}
        <Box
          component={RouterLink}
          to={landingPath()}
          aria-label="One App home"
          sx={{
            display: "flex",
            alignItems: "center",
            textDecoration: "none",
            color: "inherit",
            borderRadius: 1,
            "&:focus-visible": {
              outline: 2,
              outlineStyle: "solid",
              outlineColor: "primary.main",
              outlineOffset: 2,
            },
          }}
        >
          {/* The brand lockup with ChoreoLabsMark and "One" wordmark in Sora. */}
          <BrandLockup />
        </Box>
      </Header.Brand>

      <Box sx={{ flexGrow: 1, minWidth: 0 }} />

      <IconButton
        size="small"
        onClick={() => setResultsOpen(true)}
        // Opens the full-screen search (phones), which also reaches Novera.
        aria-label="Search"
        sx={{
          display: { xs: "inline-flex", sm: "none" },
          color: "text.secondary",
          p: 1,
        }}
      >
        <SearchIcon size={18} />
      </IconButton>

      {/* Hand-built search pill using InputBase rather than Oxygen's SearchBar:
          Oxygen's SearchBar wraps a standard 40px OutlinedInput with rigid padding and fixed
          startAdornment. The TopBar search pill needs a 40px height, form-level submit
          handling, custom focus-ring glowing around the entire pill, and dynamic right-side
          swapping between the shortcut badge (⌘K) and clear button. */}
          <ClickAwayListener onClickAway={closeSuggestions}>
          <Box sx={{ display: "contents" }}>
          <Box
            ref={setPillEl}
            component="form"
            onSubmit={handleSearchSubmit}
            onClick={() => inputRef.current?.focus()}
            sx={{
              display: { xs: "none", sm: "flex" },
              cursor: "text",
              flexShrink: 0,
              width: hasPinned
                ? { sm: 200, md: 260, lg: 320 }
                : { sm: 280, md: 400, lg: 640 },
              alignItems: "center",
              gap: 1.25,
              bgcolor: "action.hover",
              border: 1,
              borderColor: isFocused ? "primary.main" : "divider",
              // A 20px corner: well rounded, but still a search field rather than a capsule.
              borderRadius: "20px",
              // Room for the Novera button at the start of the pill (hidden below md when pinned).
              pl: hasPinned ? { sm: 1.75, md: 0.75 } : 0.75,
              pr: 1.75,
              py: 0.5,
              minHeight: 40,
              color: "text.secondary",
              transition: "border-color .15s, width .15s, box-shadow .15s",
              boxShadow: isFocused
                ? (t) =>
                    `0 0 0 1px ${
                      t.vars
                        ? `rgba(${t.vars.palette.primary.mainChannel} / ${t.palette.mode === "dark" ? 0.45 : 0.25})`
                        : alpha(t.palette.primary.main, t.palette.mode === "dark" ? 0.45 : 0.25)
                    }`
                : "none",
              "&:hover": { borderColor: isFocused ? "primary.main" : "text.disabled" },
            }}
          >
            {/* Ask Novera: an icon button first in the search pill; asks Novera the
                typed text, or opens Novera when nothing is typed. Its tooltip
                describes it (describeChild keeps the button's own name). Hidden
                below md when pinned apps leave the pill only 200px; the Ask Novera
                row in the suggestions still reaches Novera there. */}
            <Tooltip
              describeChild
              arrow
              placement="bottom-start"
              title={
                <Box sx={{ py: 0.25 }}>
                  <Box component="span" sx={{ display: "block", fontWeight: 700 }}>
                    Ask Novera
                  </Box>
                  <Box component="span" sx={{ display: "block", opacity: 0.85 }}>
                    Chat with Novera, Choreo Labs&rsquo; assistant
                  </Box>
                </Box>
              }
            >
              <IconButton
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  // Asks Novera what is typed in the search bar, as the same
                  // button does in the phone search; with nothing typed, it
                  // opens Novera to start a chat.
                  closeSuggestions();
                  openNovera(searchQuery.trim() || undefined);
                }}
                aria-label="Ask Novera"
                sx={{
                  display: hasPinned ? { sm: "none", md: "inline-flex" } : "inline-flex",
                  flexShrink: 0,
                  width: 30,
                  height: 30,
                  borderRadius: "14px",
                  bgcolor: "primary.main",
                  color: "primary.contrastText",
                  "&:hover": { bgcolor: "primary.dark" },
                }}
              >
                <SparklesIcon size={18} />
              </IconButton>
            </Tooltip>
            <SearchIcon size={16} style={{ flexShrink: 0 }} />
            <InputBase
              inputRef={inputRef}
              placeholder={searchingEmbedded ? `Search ${embeddedName} or jump to…` : "Search apps"}
              value={searchQuery}
              onChange={(e) => {
                const value = e.target.value;
                setSearchQuery(value);
                // Suggestions as you type, in the dropdown; typing stays here.
                setSuggestOpen(Boolean(value.trim()));
                setActiveIndex(-1);
              }}
              onFocus={() => {
                setIsFocused(true);
                if (searchQuery.trim()) setSuggestOpen(true);
              }}
              onBlur={() => setIsFocused(false)}
              // A click back into the field (already focused) reopens the suggestions.
              onClick={() => {
                if (searchQuery.trim()) setSuggestOpen(true);
              }}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing) return;
                if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                  if (!suggestions.length) return;
                  e.preventDefault();
                  setSuggestOpen(true);
                  const step = e.key === "ArrowDown" ? 1 : -1;
                  setActiveIndex((i) =>
                    // Nothing highlighted yet: ↓ picks the first row, ↑ the last one.
                    i < 0 ? (step > 0 ? 0 : suggestions.length - 1) : (i + step + suggestions.length) % suggestions.length,
                  );
                } else if (e.key === "Backspace" && !searchQuery && searchingEmbedded) {
                  // On an empty box, Backspace removes the app's chip: search every app.
                  changeEmbeddedScope(false);
                } else if (e.key === "Escape") {
                  // Clears and closes the suggestions; focus stays in the field, so typing can carry on.
                  setSearchQuery("");
                  setResultsOpen(false);
                  closeSuggestions();
                }
              }}
              inputProps={{
                "aria-label": searchingEmbedded ? `Search ${embeddedName} and apps` : "Search apps",
                role: "combobox",
                "aria-autocomplete": "list",
                "aria-expanded": showSuggestions,
                "aria-controls": showSuggestions ? suggestionsId : undefined,
                "aria-activedescendant":
                  showSuggestions && activeIndex >= 0 ? suggestionDomId(suggestionsId, activeIndex) : undefined,
              }}
              sx={{
                flex: 1,
                fontSize: 13.5,
                color: "text.primary",
                "& input": { p: 0 },
              }}
            />

            {searchingEmbedded ? (
              <Chip
                size="small"
                variant="outlined"
                label={embeddedName}
                aria-label={`Searching ${embeddedName} first. Remove to search all apps.`}
                onDelete={(e) => {
                  e.stopPropagation();
                  changeEmbeddedScope(false);
                  inputRef.current?.focus();
                }}
                sx={{ flexShrink: 0, height: 22, fontWeight: 600 }}
              />
            ) : offersEmbeddedSearch ? (
              // Removed: offered again, faded, so searching the app first is one click away.
              <Chip
                size="small"
                variant="outlined"
                label={`+ ${embeddedName}`}
                aria-label={`Search ${embeddedName} first`}
                onClick={(e) => {
                  e.stopPropagation();
                  changeEmbeddedScope(true);
                  inputRef.current?.focus();
                }}
                sx={{ flexShrink: 0, height: 22, fontWeight: 600, opacity: 0.6, "&:hover": { opacity: 1 } }}
              />
            ) : null}
            {searchQuery ? (
              <IconButton
                size="small"
                onClick={(e) => {
                  e.stopPropagation();
                  handleClear();
                }}
                aria-label="Clear search"
                sx={{ p: 0.25, color: "text.secondary" }}
              >
                <XIcon size={14} />
              </IconButton>
            ) : (
              <Box
                sx={{
                  ml: "auto",
                  display: { xs: "none", md: "block" },
                  bgcolor: "background.paper",
                  border: 1,
                  borderColor: "divider",
                  borderRadius: 0.75,
                  px: 0.75,
                  flexShrink: 0,
                }}
              >
                <Typography variant="caption">{SHORTCUT_HINT}</Typography>
              </Box>
            )}
          </Box>
          <SearchSuggestions
            anchorEl={pillEl}
            open={showSuggestions}
            query={searchQuery}
            suggestions={suggestions}
            activeIndex={activeIndex}
            listId={suggestionsId}
            embeddedLabel={searchingEmbedded ? `In ${embeddedName}` : undefined}
            embeddedLoading={embeddedLoading}
            onHover={setActiveIndex}
            onPick={pickSuggestion}
          />
          </Box>
          </ClickAwayListener>

      {/* Takes the flexible middle slot, collapsing to a plain spacer when
          nothing is pinned. */}
      <PinnedTabs />

      <Header.Actions>
        {/* Room for the loaded app's own buttons (CSM's recently viewed) while it
            runs here; the app draws them into this element itself */}
        {inEmbeddedApp && (
          <Box ref={embeddedActionsRef} sx={{ display: "flex", alignItems: "center" }} />
        )}
        {/* Swag Store's shortcut. Renders
            nothing while its preview flag is off. */}
        <StoreButton />
        <PinThisPageButton />
        {/* Palette, then light/dark within it — two separate choices, both
            persisted, deliberately adjacent. The tour treats them as one thing,
            so the marker sits on a wrapper rather than on either control. */}
        <Box sx={{ display: "flex", alignItems: "center" }} data-tour="theme">
          <ThemeSelect />
          {/* Oxygen's own 3-state cycle: light → dark → system. */}
          <ColorSchemeToggle size="small" />
        </Box>
        <UserProfileMenu />
      </Header.Actions>

      {/* Full-screen search, for phones (the search field above is hidden there) */}
      {resultsOpen && (
        <AskNoveraPalette
          anchorEl={pillEl}
          onClose={() => setResultsOpen(false)}
          initialQuery={searchQuery}
          userCaps={userCaps}
          // Without these the panel shows neither the Novera button nor the Ask Novera panel.
          onAskNovera={(question) => openNovera(question)}
          onOpenNovera={() => openNovera()}
          // Keep the top bar's field in step with the panel's. Emptying it (the
          // clear button or deleting the text) closes the panel and returns to the
          // page, with focus back in the top bar's now-empty field.
          onQueryChange={(query) => {
            setSearchQuery(query);
            if (!query.trim()) setResultsOpen(false);
          }}
        />
      )}
    </Header>
  );
}

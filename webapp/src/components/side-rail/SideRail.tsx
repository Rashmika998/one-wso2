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

import { useEffect, useMemo, useState, type JSX, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Badge, Box, GlobalStyles, Link, List, Sidebar, Typography, useSidebar } from "@wso2/oxygen-ui";
import {
  ArrowUpRightIcon,
  BookOpenIcon,
  ChevronsLeftIcon,
  ChevronsRightIcon,
  ExternalLinkIcon,
  SettingsIcon,
} from "@wso2/oxygen-ui-icons-react";
import { Link as RouterLink, matchPath, useLocation, useNavigate } from "react-router";
import ScreenBadgeLabel from "@components/screen-badge/ScreenBadgeLabel";
import { screenBadgePillSx, VISUALLY_HIDDEN_SX } from "@components/screen-badge/screenBadgeSx";
import { useActivePerspective } from "@context/perspective/PerspectiveContext";
import type { PerspectiveSection } from "@constants/perspectives";
import { useUserGuideUrl } from "@features/security/api/useUserGuideUrl";
import { NOVERA_PERSPECTIVE_KEY, useNoveraRail, type NoveraRail } from "@features/novera/useNoveraRail";
import {
  activeGroupIds as activeGroupIdsFor,
  activeItemId as activeItemIdFor,
} from "./railActive";
import {
  groupNeedsAttention,
  labelWithReason,
  type RailBadge,
  type ResolveBadge,
} from "./railBadge";
import { usePerspectiveVisibility } from "./usePerspectiveVisibility";
import { useRailBadges } from "./useRailBadges";
import { withEmbeddedMenu, type EmbeddedMenu } from "./embeddedMenu";
import { menuFor, useEmbeddedApp } from "@/remotes/embeddedApp";
import { ensureDefaultNav } from "@/remotes/defaultNav";
import { connectedEmbeddedApps } from "@config/microfrontends";

// Context-sensitive left rail, built on Oxygen's compound `Sidebar`.
//
// Everything visual comes from the library: `Sidebar.ItemLabel` renders the
// selected row at weight 600 and every other row at 400, `Sidebar.ItemIcon`
// tints the active icon `primary.main`, and `Sidebar.Item` supplies the group
// chevron plus a hover flyout when the rail is collapsed. This component
// deliberately sets NO font weights, colours, or paddings of its own — if a
// style literal creeps back in here, the migration has regressed.
//
// Sections still render generically from the perspective registry: a leaf is
// either a route (`path`) or a scroll-anchor (`id`); a section with `children`
// is a collapsible group whose children are filtered by capability. A group
// with a single visible child collapses to a plain leaf (e.g. Menu → Home).
//
// Oxygen's Sidebar is id-based (`activeItem` + `onSelect`) rather than
// link-based, which suits that route/anchor duality better than the NavLink
// tree this replaces: route items are wrapped in a real anchor so
// middle-click and cmd-click still work, and anchor-only items fall through
// to `onSelect`.

interface SideRailProps {
  collapsed: boolean;
  /** Collapses or expands the rail, from the button at its foot; no button without it. */
  onToggleCollapsed?: () => void;
}

/** Id for the perspective's own landing route. */
const OVERVIEW_ID = "perspective-overview";
/** Footer row, outside any perspective — it is a global page, not a section. */
const SETTINGS_ID = "settings";
const SETTINGS_PATH = "/settings";
/** Footer row that collapses or expands the rail. */
const COLLAPSE_ID = "rail-collapse";

// Left padding for a sub-item, so its label lines up with its parent's label
// rather than with the parent's icon.
//
// Oxygen indents a nested row by depth alone — `paddingLeft: spacing(2 + depth*2)`
// — which puts a depth-1 label 40px from the rail edge (8 margin + 32 padding).
// But a parent row carries an icon, so ITS label starts at 60px:
//   8 margin + 16 padding + 20 icon + 16 icon gutter.
// Left at the default, every sub-item hangs 20px to the left of the item it
// belongs to. spacing(6.5) = 52px, so 8 + 52 lands the sub-label at exactly 60.
//
// Only applies to expanded rows: Oxygen renders nested items through a popover,
// not this list, when the rail is collapsed.
const NESTED_LABEL_PL = 6.5;

// Oxygen's ItemLabel sets `overflow: hidden; white-space: nowrap` but no
// `text-overflow`, so a label wider than the rail is cut mid-glyph — it reads
// as a typo ("Active employee repor") rather than as truncation. Rail labels
// should be short enough not to need this, but it's the difference between a
// graceful degrade and a bug report the next time one grows.
// `display: block` is load-bearing, not tidying: MUI renders the primary text
// as an inline <span>, and `text-overflow` has no effect on an inline box — the
// property applies but never renders an ellipsis. Verified in a browser.
const ELLIPSIS_SX = {
  "& .MuiListItemText-primary": {
    display: "block",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
} as const;

// MenuApp.wrapLabels: wrap to two lines instead of the ellipsis (fits the 44px row).
// Oxygen sets nowrap on the root too, so both levels are reset.
const WRAP_SX = {
  whiteSpace: "normal",
  "& .MuiListItemText-primary": {
    display: "-webkit-box",
    WebkitBoxOrient: "vertical",
    WebkitLineClamp: 2,
    overflow: "hidden",
    whiteSpace: "normal",
    overflowWrap: "anywhere",
    lineHeight: 1.25,
  },
} as const;
const BADGED_WRAP_SX = { ...WRAP_SX, mr: 1 } as const;

/** Size, in px, Oxygen's Sidebar.ItemIcon gives a row icon. */
const RAIL_ICON_SIZE = 20;

/**
 * Diameter, in px, of the dot on a group's header, and of the dot at the end of a collapsed-rail popup entry for a row
 * without an icon.
 */
const GROUP_DOT_SIZE = 8;

/**
 * Moves a row's dot to the end of its entry in a group's collapsed-rail popup, for a row without an icon. Oxygen
 * builds each entry from the row's icon and label alone, so the dot can only travel in the icon's slot; left there,
 * it would push the label out of line with the others.
 */
const POPUP_END_DOT_STYLES = (
  <GlobalStyles
    styles={(theme) => ({
      ".MuiListItemIcon-root:has(> [data-rail-end-dot])": {
        position: "absolute",
        right: theme.spacing(2),
        top: "50%",
        transform: "translateY(-50%)",
      },
    })}
  />
);

/** What a screen reader hears for the dot on a group's header. */
const GROUP_ATTENTION_TEXT = "Needs attention.";

/** A row label with a badge after it, kept clear of the badge when it truncates. */
const BADGED_LABEL_SX = { ...ELLIPSIS_SX, mr: 1 } as const;

/**
 * The left rail of the active perspective. Novera's rows are its saved chats,
 * known only at runtime, so its rail is built by useNoveraRail; every other
 * app's comes from the registry, with any loaded app's own menu in it.
 */
export default function SideRail({ collapsed, onToggleCollapsed }: SideRailProps): JSX.Element {
  const active = useActivePerspective();
  return active.key === NOVERA_PERSPECTIVE_KEY ? (
    <NoveraSideRail collapsed={collapsed} onToggleCollapsed={onToggleCollapsed} />
  ) : (
    <PerspectiveRail collapsed={collapsed} onToggleCollapsed={onToggleCollapsed} />
  );
}

/** Novera's rail: New chat, then the saved chats grouped by day. */
function NoveraSideRail({ collapsed, onToggleCollapsed }: SideRailProps): JSX.Element {
  const rail = useNoveraRail();
  return <PerspectiveRail collapsed={collapsed} onToggleCollapsed={onToggleCollapsed} novera={rail} />;
}

/** The left rail of the active perspective: its overview, its sections with their badges, and Settings. */
function PerspectiveRail({
  collapsed,
  onToggleCollapsed,
  novera,
}: SideRailProps & { novera?: NoveraRail }): JSX.Element {
  const active = useActivePerspective();
  const navigate = useNavigate();
  const location = useLocation();
  // Handed to a row's `onSelect` action — see PerspectiveSection.onSelect.
  const queryClient = useQueryClient();

  // Who can see what. This used to be ~100 lines of gate wiring right here,
  // which made the rail the only thing in the app that knew — see
  // usePerspectiveVisibility for why the perspective landing routes need the
  // same answer and why a second copy of it would drift.
  const { resolveVisible } = usePerspectiveVisibility();
  const { resolveBadge } = useRailBadges();

  // Apps loaded from their own deployment that this perspective lists: each
  // one's row becomes a group of its own menu, as soon as that is known (the
  // live menu while the app runs, else the one its deployment lists; see
  // defaultNav). Fetched when the perspective is shown, and only for an app
  // whose row this user can see: fetching it runs the app's code in this page
  // and tells its host about the visit. While visibility is still resolving
  // the row reads as hidden, so nothing is fetched until it is known.
  const perspectiveApps = useMemo(
    () => connectedEmbeddedApps.filter((app) => app.perspective === active.key),
    [active.key],
  );
  const visibleAppIds = perspectiveApps
    .filter((app) => {
      const row = (active.sections ?? []).find((s) => s.path === app.basePath);
      return row !== undefined && resolveVisible(row);
    })
    .map((app) => app.id)
    .join(",");
  useEffect(() => {
    const ids = new Set(visibleAppIds.split(","));
    for (const app of perspectiveApps) if (ids.has(app.id)) ensureDefaultNav(app);
  }, [perspectiveApps, visibleAppIds]);
  // Only the fields the menus are built from, so a change elsewhere in the store
  // (every keystroke in the search box, say) does not re-render the rail.
  const activeAppId = useEmbeddedApp((s) => s.activeAppId);
  const liveNav = useEmbeddedApp((s) => s.nav);
  const navRejected = useEmbeddedApp((s) => s.navRejected);
  const defaultNavs = useEmbeddedApp((s) => s.defaultNavs);
  const menus = useMemo<EmbeddedMenu[]>(
    () =>
      perspectiveApps.flatMap((app) => {
        const items = menuFor({ activeAppId, nav: liveNav, navRejected, defaultNavs }, app.id);
        return items ? [{ basePath: app.basePath, items }] : [];
      }),
    [perspectiveApps, activeAppId, liveNav, navRejected, defaultNavs],
  );
  // `resolveVisible` is a new function on every render, so the sections depend
  // on the ids it let through instead (the same rows it was asked about).
  const noveraSections = novera?.sections;
  const sections = useMemo(() => {
    if (noveraSections) return noveraSections;
    const shown = new Set(visibleAppIds.split(","));
    const appIdAt = (path: string | undefined) => perspectiveApps.find((app) => app.basePath === path)?.id;
    return withEmbeddedMenu(active.sections ?? [], menus, (section) => shown.has(appIdAt(section.path) ?? ""));
  }, [noveraSections, active.sections, menus, perspectiveApps, visibleAppIds]);

  // The GRC user guide link, served by the GRC backend rather than carried in
  // this perspective's own registry data — see useUserGuideUrl. Fetched only
  // while Security and Compliance is active, same as every other
  // perspective-scoped gate in usePerspectiveVisibility.
  const userGuide = useUserGuideUrl(active.key === "security");

  // Manual open/close choices for groups the user has explicitly clicked.
  // These win: navigating into a group opens it, and closing it again is
  // allowed even while you are inside it.
  const [overrides, setOverrides] = useState<Map<string, boolean>>(new Map());

  // Whichever group contains the current route opens itself. Otherwise landing
  // on e.g. Reports via a direct link, browser back/forward, or the waffle
  // renders that group collapsed while you're actively on one of its own pages,
  // hiding both where you are and its sibling links.
  //
  // It used to be forced open, with the header made non-interactive so a click
  // that could do nothing did not read as the rail being broken. Opening on its
  // own is the useful half; refusing to close again was not. Collapsing it does
  // hide the row marking where you are — but that is now a state the user chose,
  // which is how every other accordion behaves.
  const activeGroupIds = useMemo(
    () => activeGroupIdsFor(sections, location.pathname),
    [sections, location.pathname],
  );

  // Oxygen wants a Record, not a Set.
  const expandedMenus = useMemo(() => {
    const map: Record<string, boolean> = {};
    // Novera's day groups (Today, Yesterday…) start open, like a chat history.
    for (const id of novera?.groupIds ?? []) map[id] = true;
    for (const id of activeGroupIds) map[id] = true;
    for (const [id, isOpen] of overrides) map[id] = isOpen;
    return map;
  }, [activeGroupIds, overrides, novera?.groupIds]);

  const onToggleExpand = (id: string) => {
    setOverrides((prev) => new Map(prev).set(id, !expandedMenus[id]));
  };

  // Which row reads as selected. Resolved from the URL rather than from
  // click state, so a deep link, a browser Back, or the waffle all highlight
  // correctly. Leaves win over the perspective overview, which is why the
  // sections are checked first.
  const activeItem = useMemo(() => {
    // Settings sits outside the registry, so it is matched before the sections.
    if (matchPath(SETTINGS_PATH, location.pathname)) return SETTINGS_ID;
    // Novera's rows differ only in ?chat=, which the path match can't see.
    if (novera) return novera.activeItem;
    return activeItemIdFor({
      sections,
      pathname: location.pathname,
      overviewPath: active.path,
      overviewId: OVERVIEW_ID,
    });
  }, [sections, active.path, location.pathname, novera]);

  // Scroll a canvas anchor into view. If we're on a sub-route of the
  // perspective (e.g. a Leave screen) rather than its overview page, jump to
  // the overview first, then scroll once its DOM has mounted.
  const scrollToSection = (id: string) => {
    const tryScroll = () => {
      const el = document.getElementById(id);
      if (!el) return false;
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      return true;
    };
    // Retry across frames rather than guessing a delay. A fixed timeout has to
    // be long enough for the slowest render, and when it isn't, the scroll
    // silently never happens and the user just lands at the top of the
    // overview. This also stays correct when routes become lazy-loaded, which
    // is exactly when a guessed delay would start being too short. Bounded so
    // an id that never mounts can't spin forever.
    const scrollWhenReady = (attemptsLeft: number) => {
      if (tryScroll() || attemptsLeft === 0) return;
      requestAnimationFrame(() => scrollWhenReady(attemptsLeft - 1));
    };
    if (active.path && location.pathname !== active.path) {
      navigate(active.path);
      scrollWhenReady(30);
    } else {
      tryScroll();
    }
  };

  // Every routable id in the current perspective, so `onSelect` can navigate
  // for rows that aren't wrapped in an anchor (see LeafItem: nested rows can't
  // be, because Oxygen clones them to inject `depth`).
  const pathById = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of sections) {
      if (s.path) map.set(s.id, s.path);
      for (const c of s.children ?? []) {
        if (c.path) map.set(c.id, c.path);
      }
    }
    return map;
  }, [sections]);

  // Every row that runs an action instead of navigating — see
  // PerspectiveSection.onSelect.
  const actionById = useMemo(() => {
    const map = new Map<string, NonNullable<PerspectiveSection["onSelect"]>>();
    for (const s of sections) {
      if (s.onSelect) map.set(s.id, s.onSelect);
      for (const c of s.children ?? []) {
        // Kept for link rows too: the collapsed rail's flyout draws a row
        // without its link and only reports the selection (see onSelect).
        if (c.onSelect) map.set(c.id, c.onSelect);
      }
    }
    return map;
  }, [sections]);

  // Nested rows whose address is known ahead (a linked app): drawn as anchors
  // in the expanded rail.
  const linkIds = useMemo(
    () => new Set(sections.flatMap((s) => (s.children ?? []).filter((c) => c.outboundUrl).map((c) => c.id))),
    [sections],
  );

  // Top-level route rows navigate through their own wrapping anchor; nested
  // rows and scroll-anchors arrive here.
  const onSelect = (id: string) => {
    // Not in pathById: Settings belongs to no perspective, so it is routed here
    // rather than through the registry.
    if (id === SETTINGS_ID) {
      // Carry the perspective along. Settings belongs to none of them — it is
      // reached from all of them, and it is where the default perspective is
      // chosen — so the rail has nothing in the URL to keep it where it was.
      // Passing it in the navigation itself is the one place this can live
      // without a ref or an effect, both of which the hooks lint rules refuse.
      navigate(SETTINGS_PATH, { state: { fromPerspective: active.key } });
      return;
    }
    if (id === OVERVIEW_ID) return;
    if (id === COLLAPSE_ID) {
      onToggleCollapsed?.();
      return;
    }
    // A link row in the expanded rail: its own anchor opened the site, so
    // running the action too would open it twice. The collapsed rail's flyout
    // draws the row without the link, so there the action is what opens it.
    if (!collapsed && linkIds.has(id)) return;
    const action = actionById.get(id);
    if (action) {
      action({ queryClient });
      return;
    }
    const path = pathById.get(id);
    if (path) {
      // Carry the perspective along, same as the Settings navigation above.
      // Harmless for a path that lives under this perspective's own prefix
      // (findPerspectiveByPath resolves it directly and never reads this
      // state) — load-bearing for one that doesn't, like Banking admin's
      // /banking/admin, which is reachable from both Finance and People Ops
      // and can't live under either one's own path prefix. Without this,
      // landing there would fall back to the Me rail instead of keeping
      // whichever of the two the caller actually came from.
      // Novera's rows (its chats and New chat) replace the entry, as switching
      // chats always has: Back leaves Novera instead of stepping through chats.
      navigate(path, { replace: Boolean(novera), state: { fromPerspective: active.key } });
      return;
    }
    scrollToSection(id);
  };

  return (
    <Sidebar
      collapsed={collapsed}
      activeItem={activeItem}
      expandedMenus={expandedMenus}
      onSelect={onSelect}
      onToggleExpand={onToggleExpand}
    >
      {POPUP_END_DOT_STYLES}
      {/* flex column: lets the pinned-to-bottom category below push itself to
          the foot of this scroll area with `mt: auto`, rather than flowing
          directly under the main one. showDividers off: Nav would otherwise
          draw its own rule between the two categories, on top of the gap
          `mt: auto` already opens up. */}
      <Sidebar.Nav showDividers={false} sx={{ display: "flex", flexDirection: "column" }}>
        <Sidebar.Category>
          <Sidebar.CategoryLabel>{active.label}</Sidebar.CategoryLabel>

          {/* The perspective's own landing page. Previously this was a
              clickable eyebrow label; as a real row it can also be
              highlighted when you're on it.

              Dropped for the perspectives whose landing only forwards you to
              the first row below it — see `forwardsToFirstItem`. The route is
              still there and still reached (switching perspective goes to it),
              but as a rail row it would be a destination that bounces, and one
              that renders as selected for a split second on a screen you are
              about to leave. */}
          {active.path && !active.forwardsToFirstItem && (
            <Sidebar.Item id={OVERVIEW_ID} link={routeLink(active.path, active.key)}>
              <Sidebar.ItemIcon>
                <active.icon />
              </Sidebar.ItemIcon>
              <Sidebar.ItemLabel>Overview</Sidebar.ItemLabel>
            </Sidebar.Item>
          )}

          {sections.map((s) => (
            <SectionNode
              key={s.id}
              section={s}
              resolveVisible={resolveVisible}
              resolveBadge={resolveBadge}
              containsActiveRoute={activeGroupIds.has(s.id)}
              fromPerspective={active.key}
              replace={Boolean(novera)}
            />
          ))}

          {sections.length === 0 && !collapsed && (
            <Box sx={{ px: 3, py: 1 }}>
              <Typography variant="body2" color="text.secondary">
                No sub-sections yet. Use the app switcher to change function.
              </Typography>
            </Box>
          )}
        </Sidebar.Category>

        {/* A second top-level child of Sidebar.Nav, not a row joining the
            list inside the first Category — that's what lets `mt: "auto"`
            push it down the flex column to the foot of the scroll area,
            opening a gap from the groups above. showDividers is off, so no
            rule is drawn between the two; the gap alone is the separation.
            Only Security and Compliance has anything to put here today. */}
        {active.key === "security" && userGuide.data?.url && (
          <Sidebar.Category sx={{ mt: "auto" }}>
            <LeafItem id="security-user-guide" label="User Guide" icon={BookOpenIcon} href={userGuide.data.url} />
          </Sidebar.Category>
        )}
      </Sidebar.Nav>

      <Sidebar.Footer showDivider>
        {/* The footer is not a list, and Sidebar.Item is an li, so it needs one. */}
        {/* The tour marker sits on the list, not inside the label. Oxygen
            names a collapsed row with String(label children), and a span
            there becomes the accessible name "[object Object]". */}
        <Box component="ul" data-tour="settings" sx={{ m: 0, p: 0, listStyle: "none" }}>
        <Sidebar.Item id={SETTINGS_ID}>
          <Sidebar.ItemIcon>
            <SettingsIcon />
          </Sidebar.ItemIcon>
          <Sidebar.ItemLabel>Settings</Sidebar.ItemLabel>
        </Sidebar.Item>
        {onToggleCollapsed && (
          <Sidebar.Item id={COLLAPSE_ID}>
            <Sidebar.ItemIcon>{collapsed ? <ChevronsRightIcon /> : <ChevronsLeftIcon />}</Sidebar.ItemIcon>
            <Sidebar.ItemLabel>{collapsed ? "Expand" : "Collapse"}</Sidebar.ItemLabel>
          </Sidebar.Item>
        )}
        </Box>
      </Sidebar.Footer>
    </Sidebar>
  );
}

/**
 * The anchor for a rail row, passed as `Sidebar.Item`'s `link` so the row stays
 * `li > a` and middle-click still opens a new tab. Wrapping the item in the
 * anchor instead makes the list `ul > a > li`, which a screen reader does not
 * treat as a list.
 *
 * `fromPerspective` is navigation state, same as SideRail's own Settings
 * navigation. Harmless for a route under this perspective's own path prefix
 * (PerspectiveProvider resolves it directly and never reads this state) —
 * load-bearing for one that isn't, like Due Diligence's routes, which are
 * reachable from both Finance and Legal and can't live under either one's
 * own prefix.
 */
function routeLink(to: string, fromPerspective?: string, replace?: boolean) {
  return (
    <Link
      component={RouterLink}
      to={to}
      replace={replace}
      state={fromPerspective ? { fromPerspective } : undefined}
      color="inherit"
      underline="none"
    />
  );
}

/**
 * One registry section: a collapsible app group, a single-child group
 * flattened to a leaf, or a plain leaf (route or scroll-anchor).
 *
 * Nesting in Oxygen 0.6.0 is expressed by placing child `Sidebar.Item`s
 * *inside* the parent's children — there is no `hasChildren` / `nested` prop
 * in this version, whatever the bundled docs show.
 */
function SectionNode({
  section,
  resolveVisible,
  resolveBadge,
  containsActiveRoute,
  fromPerspective,
  replace,
}: {
  section: PerspectiveSection;
  resolveVisible: (section: PerspectiveSection) => boolean;
  resolveBadge: ResolveBadge;
  /**
   * True while this group holds the current route, which tints its icon so an
   * expanded group signals that you are inside it. Oxygen computes an equivalent
   * internally but only spends it when the rail is collapsed, and the child row
   * carrying the highlight has no icon.
   *
   * It no longer makes the header non-interactive: the group opens itself on
   * navigation, and closing it again is the user's business.
   */
  containsActiveRoute: boolean;
  /** The perspective this section is rendered under — see routeLink. */
  fromPerspective: string;
  /** Its links replace the history entry instead of adding one (Novera's chats). */
  replace?: boolean;
}): JSX.Element | null {
  const { collapsed, expandedMenus } = useSidebar();

  // Screens offered as tabs stay children of the section (pins name them from
  // there) and are not rows. The row is the app, and it opens its first screen.
  if (section.inTabs) {
    if (!resolveVisible(section)) return null;
    return (
      <LeafItem
        id={section.id}
        label={section.label}
        icon={section.icon}
        to={section.path}
        fromPerspective={fromPerspective}
        replace={replace}
        // The row's own badge only, not its tabs'.
        badge={resolveBadge(section.id)}
      />
    );
  }

  if (section.children && section.children.length > 0) {
    const visible = section.children.filter((c) => resolveVisible(c));
    if (visible.length === 0) return null;

    // Single visible child → collapse the group to a plain leaf pointing
    // straight at it (e.g. Menu → its one Home item).
    //
    // Unless the app opts out. An app that is permanently one screen reads
    // better collapsed; one that is about to gain siblings does not, because the
    // child's name vanishes from the rail until the second one arrives.
    if (visible.length === 1 && !section.alwaysGroup) {
      const only = visible[0];
      return (
        <LeafItem
          id={only.id}
          label={section.label}
          icon={section.icon}
          to={only.path}
          fromPerspective={fromPerspective}
          replace={replace}
          // The row stands for the child, so the child's badge comes before the group's own.
          badge={resolveBadge(only.id) ?? resolveBadge(section.id)}
        />
      );
    }

    // An open group shows each child's badge on the child's own row instead.
    const showsChildBadges = !collapsed && Boolean(expandedMenus?.[section.id]);
    const needsAttention = showsChildBadges
      ? Boolean(resolveBadge(section.id))
      : groupNeedsAttention(section, resolveBadge, resolveVisible);

    return (
      <GroupList>
        <Sidebar.Item id={section.id}>
          <Sidebar.ItemIcon
            sx={containsActiveRoute ? { color: "primary.main" } : undefined}
          >
            {railIcon(section.icon, collapsed && needsAttention)}
          </Sidebar.ItemIcon>
          <Sidebar.ItemLabel sx={needsAttention ? BADGED_LABEL_SX : ELLIPSIS_SX}>
            {collapsed && needsAttention ? labelWithReason(section.label, GROUP_ATTENTION_TEXT) : section.label}
          </Sidebar.ItemLabel>
          {needsAttention ? railGroupDot() : null}
          {/* Literal Sidebar.Item elements, NOT a wrapper component. Oxygen
              renders a group's children with
              `cloneElement(child, { depth: depth + 1 })` and separately reads
              `child.props.id` / `extractItemContent(child.props.children)` to
              build the collapsed-rail flyout. Any wrapper — a Link, or one of
              our own components — swallows the injected `depth` and hides the
              label from that flyout. These rows navigate via `onSelect`. */}
          {visible.map((c) => {
            // A row that names an icon wears it, starting where the parent label
            // starts. A row that doesn't stays a plain label lined up with that
            // word. The label itself stays a string: the collapsed flyout reads
            // it with String(children), and an element there becomes
            // "[object Object]".
            const Icon = c.icon;
            const badge = resolveBadge(c.id);
            // On a collapsed rail, the popup shows only the child's icon and label, so the dot marks the icon.
            const dot = collapsed ? badge : undefined;
            return (
              <Sidebar.Item
                key={c.id}
                id={c.id}
                sx={{ pl: NESTED_LABEL_PL }}
                // A known address is a real anchor, so the row can be copied,
                // middle-clicked or opened from the context menu like any link.
                // Passed as `link` so the row stays `li > a` (see routeLink).
                link={
                  c.outboundUrl ? (
                    <Link href={c.outboundUrl} target="_blank" rel="noopener noreferrer" color="inherit" underline="none" />
                  ) : undefined
                }
              >
                {Icon || dot ? (
                  <Sidebar.ItemIcon>{railIcon(Icon, Boolean(dot), dot && (dot.reason ?? dot.label))}</Sidebar.ItemIcon>
                ) : null}
                <Sidebar.ItemLabel sx={c.wrapLabel ? (badge ? BADGED_WRAP_SX : WRAP_SX) : badge ? BADGED_LABEL_SX : ELLIPSIS_SX}>
                  {c.label}
                </Sidebar.ItemLabel>
                {badge ? railBadgePill(badge, !c.opensInNewTab) : null}
                {/* The launcher's mark for a tile that leaves One WSO2 (see
                    WaffleOverlay). Inside a badge only because Oxygen takes any
                    other child of a row for a nested item; the badge is drawn
                    without its pill. */}
                {c.opensInNewTab ? (
                  <Sidebar.ItemBadge
                    color="default"
                    // The row button keeps spacing(2) clear on its right; the
                    // arrow sits in that gutter instead of taking label room.
                    sx={{ bgcolor: "transparent", mr: -1.5 }}
                  >
                    {/* Centres the arrow, and takes back the chip label's 8px
                        sides: 4px on the left, none on the right. */}
                    <Box sx={{ display: "flex", ml: -0.5, mr: -1 }}>
                      <ArrowUpRightIcon size={11} />
                      {/* The arrow is hidden from screen readers, and the row
                          is a button, not a link, so this says it instead. */}
                      <Box component="span" sx={VISUALLY_HIDDEN_SX}>
                        (opens in a new tab)
                      </Box>
                    </Box>
                  </Sidebar.ItemBadge>
                ) : null}
              </Sidebar.Item>
            );
          })}
        </Sidebar.Item>
      </GroupList>
    );
  }

  if (!resolveVisible(section)) return null;
  return (
    <LeafItem
      id={section.id}
      label={section.label}
      icon={section.icon}
      to={section.path}
      href={section.externalUrl}
      fromPerspective={fromPerspective}
      replace={replace}
      badge={resolveBadge(section.id)}
    />
  );
}

/**
 * A row's badge as a pill at the end of the row. Returns a literal `Sidebar.ItemBadge`, not a
 * component: Oxygen treats any other child of a row as a nested row.
 *
 * @param atRowEnd - whether nothing follows the pill, so it takes the empty chevron slot and lines
 *   up with the chevrons.
 */
function railBadgePill(badge: RailBadge, atRowEnd: boolean): JSX.Element {
  return (
    <Sidebar.ItemBadge color="primary" sx={{ ...screenBadgePillSx(badge), ml: "auto", mr: atRowEnd ? -2 : 0.5 }}>
      <ScreenBadgeLabel badge={badge} />
    </Sidebar.ItemBadge>
  );
}

/**
 * The dot on a group's header, read as "Needs attention." by screen readers, with no hover text.
 * Returns a literal `Sidebar.ItemBadge`; see {@link railBadgePill}.
 */
function railGroupDot(): JSX.Element {
  return (
    <Sidebar.ItemBadge
      color="primary"
      sx={{
        ml: "auto",
        mr: 0.5,
        flexShrink: 0,
        width: GROUP_DOT_SIZE,
        height: GROUP_DOT_SIZE,
        "& .MuiChip-label": { px: 0 },
      }}
    >
      <Box component="span" sx={VISUALLY_HIDDEN_SX}>
        {GROUP_ATTENTION_TEXT}
      </Box>
    </Sidebar.ItemBadge>
  );
}

/**
 * A row's icon, marked with a dot when the row has a badge to show on a collapsed rail. A row with
 * no icon gets the dot alone, drawn at the end of its entry in a group's collapsed-rail popup.
 *
 * The icon is sized here: Sidebar.ItemIcon sizes only its direct child, which would be the Badge.
 *
 * @param spoken - what a screen reader hears for the dot, for a row in a group's collapsed-rail
 *   popup. Oxygen names a popup entry by its icon and label alone, so this travels with the icon.
 */
function railIcon(Icon: PerspectiveSection["icon"], marked: boolean, spoken?: string): JSX.Element | null {
  const icon = Icon ? <Icon size={RAIL_ICON_SIZE} /> : null;
  if (!marked) return icon;
  const said = spoken ? (
    <Box component="span" sx={VISUALLY_HIDDEN_SX}>
      {spoken}
    </Box>
  ) : null;
  // With no icon to sit on, the dot goes to the end of the row; see POPUP_END_DOT_STYLES.
  if (!icon) {
    return (
      <Box
        component="span"
        data-rail-end-dot
        sx={{
          display: "block",
          width: GROUP_DOT_SIZE,
          height: GROUP_DOT_SIZE,
          borderRadius: "50%",
          bgcolor: "primary.main",
        }}
      >
        {said}
      </Box>
    );
  }
  return (
    <Badge variant="dot" color="primary" overlap="circular">
      {icon}
      {said}
    </Badge>
  );
}

/**
 * Holds a group's rows in their own list. Sidebar.Category lays its rows out in a list, so a
 * group is an <li> holding a <ul>.
 *
 * The wrapper stays mounted while the group closes. Dropping it would give the group a different
 * parent, remount it, and cut Collapse's closing animation short.
 */
function GroupList({ children }: { children: ReactNode }): JSX.Element {
  return (
    <Box component="li" sx={{ listStyle: "none" }}>
      <List disablePadding>{children}</List>
    </Box>
  );
}

/**
 * A single TOP-LEVEL row. `href` → outbound; `to` → a route; otherwise a
 * scroll-anchor.
 *
 * Only safe at the top level: this is a wrapper component, and Oxygen clones a
 * group's children to inject `depth`, which a wrapper would swallow. Nested
 * rows are written as literal `Sidebar.Item` elements at the call site instead.
 */
function LeafItem({
  id,
  label,
  icon: Icon,
  to,
  href,
  fromPerspective,
  replace,
  badge,
}: {
  id: string;
  label: string;
  icon?: PerspectiveSection["icon"];
  to?: string;
  // An address outside One WSO2 — a new-tab anchor rather than a route. Never
  // active-highlighted: no route of ours is current once the user is over
  // there, and highlighting it would claim otherwise.
  href?: string;
  /** The perspective this leaf is rendered under — see routeLink. */
  fromPerspective?: string;
  /** The link replaces the history entry instead of adding one. */
  replace?: boolean;
  /** The pill saying this row's screen has something for the person. */
  badge?: RailBadge;
}): JSX.Element {
  const { collapsed } = useSidebar();
  const dot = collapsed ? badge : undefined;
  const link = href ? (
    <Link href={href} target="_blank" rel="noopener noreferrer" color="inherit" underline="none" />
  ) : to ? (
    routeLink(to, fromPerspective, replace)
  ) : undefined;
  return (
    <Sidebar.Item id={id} link={link}>
      {Icon || dot ? <Sidebar.ItemIcon>{railIcon(Icon, Boolean(dot))}</Sidebar.ItemIcon> : null}
      {/* Plain string: Oxygen derives the collapsed-rail tooltip from
          String(ItemLabel.children). */}
      <Sidebar.ItemLabel sx={badge ? BADGED_LABEL_SX : ELLIPSIS_SX}>
        {dot ? labelWithReason(label, dot.reason ?? dot.label) : label}
      </Sidebar.ItemLabel>
      {badge ? railBadgePill(badge, !href) : null}
      {/* The one affordance that says this leaves the app. Without it an
          outbound item is indistinguishable from a route until it has already
          opened a tab. */}
      {href ? (
        <Sidebar.ItemBadge
          color="default"
          sx={{
            mr: -0.75,
            // The chip's default label padding is sized for text; an
            // icon-only badge this small just wants to fill the pill.
            "& .MuiChip-label": { display: "flex", px: "4px" },
          }}
        >
          <ExternalLinkIcon size={11} />
        </Sidebar.ItemBadge>
      ) : null}
    </Sidebar.Item>
  );
}

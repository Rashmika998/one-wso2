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

// Central perspective registry. The waffle switcher and left rail both read
// from this — one edit here changes every entry point.

import { isEngagementAppBackendConfigured, isIsacConfigured, isacUrl } from "@config/apiConfig";
import { isPreviewEnabled } from "@config/previewFeatures";
import { connectedEmbeddedApps } from "@config/microfrontends";
import { CADO2_APPS } from "@constants/cado2Apps";
import { ENGAGEMENT_APPS, MY_ENGAGEMENT_APPS } from "@constants/engagementApps";
import { otherAppRow, otherAppsSections, perspectiveOfLoadedApp } from "@constants/otherApps";
import {
  ArrowBigUpDash,
  AwardIcon,
  Box as BoxIcon,
  BarChart3,
  Book,
  BookOpenIcon,
  CheckCheckIcon,
  ClipboardCheckIcon,
  DatabaseIcon,
  ListIcon,
  UserPlusIcon,
  FileSignatureIcon,
  HouseIcon,
  LandmarkIcon,
  HeartHandshakeIcon,
  LibraryIcon,
  SettingsIcon,
  LightbulbIcon,
  LayoutDashboard,
  LucideLayoutGrid,
  RefreshCw,
  MegaphoneIcon,
  CirclePlusIcon,
  TrophyIcon,
  Volume2Icon,
  LayoutDashboardIcon,
  ChartColumnIcon,
  ActivityIcon,
  GaugeIcon,
  HistoryIcon,
  EyeIcon,
  NetworkIcon,
  RadioIcon,
  SatelliteDishIcon,
  ScaleIcon,
  ShieldIcon,
  SparklesIcon,
  TicketIcon,
  UsersIcon,
  UsersRoundIcon,
  VideoIcon,
  HandshakeIcon,
  WalletIcon,
  ServerIcon,
  ShoppingBagIcon,
  ShoppingCartIcon,
  PackageIcon,
  BellIcon,
  CoinsIcon,
  type LucideIcon,
} from "@wso2/oxygen-ui-icons-react";
import type { ComponentType } from "react";
import type { QueryClient } from "@tanstack/react-query";
import type { Capability, MenuApp } from "@constants/appMenu";
import {
  FINANCE_OVERVIEW_APPS,
  FINANCE_MASTER_DATA_APPS,
  FINANCE_PERSPECTIVE_APPS,
  ME_FINANCE_APPS,
} from "@constants/financeApps";
import { MIS_APPS } from "@constants/misApps";
import { PROCUREMENT_APPS, PROCUREMENT_TEAM_APPS } from "@constants/procurementApps";
import { DOWNLOAD_STATS_APPS } from "@constants/downloadStatsApps";
import { CLAIM_APPROVAL_PATH } from "@features/finance/approvals/claimApprovalTabs";
import { MARKETING_OPS_APPS } from "@constants/marketingOpsApps";
import { DUE_DILIGENCE_APPS } from "@constants/dueDiligenceApps";
import { SECURITY_APPS } from "@constants/securityApps";
import { ME_APPS } from "@constants/meApps";
import { ME_PAR_APPS } from "@constants/parApps";
import { ME_PROMOTION_APPS } from "@constants/promotionApps";
import { INFRA_APPS } from "@constants/infraApps";
import { NOVERA_NEW_CHAT_SECTION, NOVERA_PATH, NOVERA_PERSPECTIVE_KEY } from "@features/novera/noveraApp";
import { UMT_PATH, umtPaths } from "@features/umt/lib/umtPaths";
import { UMT_DOCUMENTATION_ITEM_ID, openUmtDocumentation } from "@features/umt/lib/umtDocumentation";
import { SMART_SEARCH_LIBRARY_PATH } from "@features/sales/smartSearch/smartSearchPaths";
import { ECHO_STATS_PATH, SALES_OVERVIEW_PATH } from "@features/sales/util/salesPaths";
import { SALES_FLIGHT_DECK_HOME_PATH, SALES_FLIGHT_DECK_LIBRARY_PATH } from "@features/sales/flight-deck/flightDeckPaths";
import { FLIGHT_DECK_ADMIN_GROUP_ID, FLIGHT_DECK_ADMIN_ROW_ID, FLIGHT_DECK_EDITOR_ID, FLIGHT_DECK_INSIGHTS_ID, FLIGHT_DECK_SEARCH_INDEX_ID, SALES_ADMIN_EDITOR_PATH, SALES_ADMIN_INSIGHTS_PATH, SALES_ADMIN_PATH, SALES_ADMIN_SEARCH_INDEX_PATH } from "@features/sales/flight-deck/admin/adminPaths";
import { REWARDS_ADMIN_GROUP_ID, REWARDS_ADMIN_SCREENS } from "@features/rewards/admin/rewardsAdminItems";
import { rewardsPaths } from "@features/rewards/rewardsPaths";
import { swagStorePaths } from "@features/swag-store/swagStorePaths";
import { SWAG_STORE_ADMIN_GROUP_ID, SWAG_STORE_ADMIN_SCREENS } from "@features/swag-store/admin/swagStoreAdminItems";
import {
  Cado2LogoIcon,
  EchoLogoIcon,
  SalesFlightDeckLogoIcon,
  type RailIconProps,
} from "@features/sales/components/SalesBrandIcons";

export interface PerspectiveSection {
  id: string; // anchor id on the perspective's page (leaf sections)
  label: string;
  // App groups (Leave, Menu, Finance) carry an icon + nested children.
  // A section with `children` renders as a collapsible group in the rail; a
  // leaf section scrolls to its `id`.
  // A line icon, or a product's own logo (see SalesBrandIcons) -- the rail only renders it.
  icon?: LucideIcon | ComponentType<RailIconProps>;
  // Visible when the caller has ANY of these capabilities (OR semantics).
  // Omitted = visible to everyone. Only app-menu registries (Leave, Finance,
  // Finance) use this.
  requires?: Capability[];
  // Extra words the top bar search finds this screen by (see MenuAppItem.keywords).
  keywords?: string[];
  children?: PerspectiveSection[];
  // When set, a leaf item is a route (rail navigates) rather than a
  // scroll-anchor. Used by the native Leave screens.
  path?: string;
  // Render as a group even with a single visible child — see MenuApp.alwaysGroup.
  alwaysGroup?: boolean;
  // One rail row whose screens the app offers as tabs — see MenuApp.inTabs.
  // Children stay so a pin can name each screen; the rail does not list them.
  // The row's path is the first item, which is where choosing the app opens.
  inTabs?: boolean;
  // When set, a leaf item leaves One WSO2 entirely: it renders as an anchor
  // that opens in a new tab, and is never route-highlighted because no route
  // of ours is active while the user is over there. Mutually exclusive with
  // `path` — a section is either somewhere we host or somewhere we don't.
  externalUrl?: string;
  // When set, choosing the row runs this instead of navigating — for a row
  // whose destination is only known at runtime. It is handed the app's
  // QueryClient, so it can read what a hook has already fetched. Mutually
  // exclusive with `path`.
  onSelect?: (context: { queryClient: QueryClient }) => void;
  // Marks an `onSelect` row whose action opens another site. The rail shows it
  // with the arrow the launcher puts on tiles that leave One WSO2. Only read on
  // a group's children: a top-level row, or a `path` row, ignores it.
  opensInNewTab?: boolean;
  // The address an `opensInNewTab` row's action opens, when it is known ahead
  // of time (a linked app's configured address). Lets a place that lists the
  // row, such as an empty perspective landing, draw a real link instead of a
  // button. Absent for a row whose destination is only known at runtime.
  outboundUrl?: string;
  // A nested row whose label may wrap onto two lines — see MenuApp.wrapLabels.
  wrapLabel?: boolean;
}

// Turn an App → items registry into rail sections: one collapsible group
// per app, each with its top-level menu items as children (scroll-anchor
// or route). Derived from the single-source-of-truth registries so the
// rail and the pages can't drift.
function appsToSections(apps: readonly MenuApp[]): PerspectiveSection[] {
  return apps.map((app) => ({
    id: `sec-app-${app.key}`,
    label: app.name,
    icon: app.icon,
    alwaysGroup: app.alwaysGroup,
    inTabs: app.inTabs,
    path: app.inTabs ? app.items[0]?.path : undefined,
    children: app.items.map((it) => ({
      id: it.id,
      label: it.label,
      icon: it.icon,
      requires: it.requires,
      path: it.path,
      keywords: it.keywords,
      ...(app.wrapLabels ? { wrapLabel: true } : {}),
    })),
  }));
}

// People Ops's prior app menu (People/Visitor/Careers) was retired per
// restructuring feedback. These are the reports being onboarded, ported from
// people-app. Every section here is live: each leaf carries the `path` the rail
// navigates to.
//
// `requires: ["admin"]` keeps the locked ones out of the rail for people who
// can't use them. It is NOT the access control: the people-app backend
// rejects non-admins on both /employees/search (org-wide) and
// /reports/employees/generate, and PeopleOpsShell turns that into an
// explanation. Someone who types the URL still gets a clear answer.
//
// Org Chart is the one section here WITHOUT `requires: ["admin"]` — same
// people-app backend as everything else here, but a different endpoint
// (/employees/basic-info) with its own access model: any employee in that
// endpoint's configured group, not a people-app admin privilege.

// Banking's admin/lead screens (Change Requests, Report, Employee
// Operations, Admin — see features/banking-admin/bankingAdminTabs.ts).
// Reachable from BOTH People Ops and Finance, because the four tabs split
// across both admin types. ONE object, included in both perspectives'
// sections below, so the two rails can't drift apart — same pattern
// DUE_DILIGENCE_APPS already uses for Finance+Legal. Gated on the banking
// backend's own GET /employee-privileges, not `requires` — see
// useBankingAdminAccess and this id's dispatch in usePerspectiveVisibility.
// Not an admin-only section: the read-only report viewer role gets past that
// gate too, for the Report tab alone, and because this is one shared object
// it shows up in whichever of the two rails they open. Intended — the role
// grants one read-only screen either way.
// Its route lives OUTSIDE both perspectives, at a neutral top-level
// /banking/admin (see App.tsx): the URL picks the rail first
// (findPerspectiveByPath), so a screen under either rail's prefix would switch
// the other rail's users to it. Due Diligence made the opposite choice: its
// routes live under /legal, so opening it from Finance shows the Legal rail.
export const BANKING_ADMIN_ITEM_ID = "banking-admin";

const BANKING_ADMIN_SECTION: PerspectiveSection = {
  id: BANKING_ADMIN_ITEM_ID,
  label: "Banking",
  icon: LandmarkIcon,
  path: "/banking/admin",
};

// Swag Store's admin screens, for the store team. Not a People Ops admin
// screen: who sees each row is the store's own roles (catalog_manager,
// fulfilment_ops) from its GET /users/me, decided by the swag-store-admin
// rail gate, never by the People Ops privileges from ONE_WSO2_PEOPLE_BACKEND_URL.
// The rows come from the store's screens table, which also says who each one
// is for.
const SWAG_STORE_ADMIN_SECTION: PerspectiveSection = {
  id: SWAG_STORE_ADMIN_GROUP_ID,
  label: "Swag Store",
  icon: ShoppingBagIcon,
  alwaysGroup: true,
  children: Object.values(SWAG_STORE_ADMIN_SCREENS).map(({ id, label, path }) => ({ id, label, path })),
};

// Rewards' admin screens, for the people who approve claims. Not a People Ops
// admin screen: who sees each row is Rewards' own roles (people_ops,
// house_organizer, catalog_manager) and whether a claim names the person as its
// approver, all from its GET /users/me, decided by the rewards-admin rail gate,
// never by the People Ops privileges from ONE_WSO2_PEOPLE_BACKEND_URL. The
// rows come from Rewards' screens table, which also says who each one is for.
const REWARDS_ADMIN_SECTION: PerspectiveSection = {
  id: REWARDS_ADMIN_GROUP_ID,
  label: "Rewards",
  icon: AwardIcon,
  alwaysGroup: true,
  children: Object.values(REWARDS_ADMIN_SCREENS).map(({ id, label, path }) => ({ id, label, path })),
};

export const PEOPLE_OPS_SECTIONS: PerspectiveSection[] = [
  {
    id: "people-org-chart",
    label: "Org Chart",
    icon: NetworkIcon,
    path: "/people-ops/org-chart",
  },
  // Subscriptions — PickMe Commute and LaaS, ported from the digiops-hr
  // subscription-app (previously a mobile microapp only). A group rather than
  // a leaf because the two screens answer to different people: everyone opts
  // themself in and out, and a much smaller set manages other employees.
  //
  // Note what is NOT here: `requires: ["admin"]`. The
  // capability vocabulary `requires` speaks is people-app privilege numbers,
  // and these screens gate on the SUBSCRIPTION service's own Asgardeo groups
  // (commuteAdminGroup / lunchAdminGroup, whose names it publishes on
  // /subscriptions/meta-info). The two are unrelated — a People Ops admin is
  // not a commute admin — so the rail asks useSubscriptionGate for these ids
  // instead, exactly as it does for Leave, Finance and Marketing Ops. See
  // SUBSCRIPTION_ITEM_IDS and the wiring in SideRail.
  // Managing other people's subscriptions is an HR action. The self-service
  // half moved to Me (see ME_SECTIONS) — a bare leaf now, not a group, since
  // only one screen is left here.
  {
    id: "people-subscriptions-manage",
    label: "Manage Subscriptions",
    icon: TicketIcon,
    path: "/people-ops/subscriptions/manage",
  },
  // par-app's Lead and Admin Views — the halves of par-app that are about
  // your reports and the org-wide cycle, not yourself (the employee side
  // moved to the Me perspective, see parApps.ts). No `alwaysGroup`,
  // deliberately, unlike Master Data below: the majority of people who can
  // see this at all are a lead OR an admin, not both, so most of the time
  // exactly one child is visible — SectionNode's own single-visible-child
  // rule then collapses this straight to a "PAR" leaf pointing at it,
  // matching the Employee side's own single-click nav under Me. Someone who
  // is both (e.g. a team head who is also a People Ops admin) still gets
  // both children visible at once, which is what keeps this a group rather
  // than a leaf for them — same mechanism, no special-casing needed.
  {
    id: "people-par",
    label: "PAR",
    icon: ClipboardCheckIcon,
    children: [
      // Note what is NOT here: `requires: ["lead"]`. one-wso2's generic
      // "lead" capability is people-app privilege 993 — unrelated to
      // par-app's own PAR-cycle-scoped isTeamLead, and not guaranteed to
      // agree with it either way. SideRail asks useParIsTeamLead for
      // this one instead (PAR_LEAD_PORTAL_ITEM_ID below), the same
      // treatment Finance/Leave/Marketing Ops/Subscriptions already get
      // for the identical reason. ParRequiresTeamLeadRoute is what
      // actually enforces access at the route either way.
      {
        id: "par-lead-portal",
        label: "Lead View",
        path: "/people-ops/performance/lead",
      },
      // Same treatment as Lead View above: gated via
      // PAR_ADMIN_PORTAL_ITEM_ID / useParIsAdmin, not `requires`.
      {
        id: "par-admin-portal",
        label: "Admin View",
        path: "/people-ops/performance/admin",
      },
    ],
  },
  // promotion-app's Lead Portal ("Time Based Promotions") — reviewing and
  // deciding on other people's promotions is People-Ops-team work, the same
  // split PAR's own Lead/Admin portals above already apply. Gated via
  // PROMOTION_LEAD_PORTAL_ITEM_ID
  // below, not `requires` — promotion-app's own Role.LEAD (read back from its
  // GET /employee-privileges) bears no fixed relationship to people-app's
  // generic "lead" capability `requires` would otherwise gate on.
  {
    id: "people-promotion",
    label: "Promotion",
    icon: AwardIcon,
    children: [
      {
        id: "promotion-lead-portal",
        label: "Time Based Promotions",
        path: "/people-ops/promotion/lead",
      },
      // A separate Lead-role screen from Time Based Promotions above,
      // listing promotions received by a lead's direct and indirect reports —
      // same lead gate, same PROMOTION_LEAD_PORTAL_ITEM_ID-style treatment,
      // its own id (PROMOTION_TEAM_HISTORY_ITEM_ID below).
      {
        id: "promotion-team-history",
        label: "Team Promotion History",
        path: "/people-ops/promotion/team-history",
      },
      // A different role gate from the two above (Role.FUNCTIONAL_LEAD,
      // not Role.LEAD) — its own id (PROMOTION_FUNCTIONAL_LEAD_PORTAL_ITEM_ID
      // below), same presentation-only treatment.
      {
        id: "promotion-functional-lead-portal",
        label: "Functional Lead Portal",
        path: "/people-ops/promotion/functional-lead",
      },
      // A third role gate (Role.PROMOTION_BOARD_MEMBER, not Role.LEAD or
      // Role.FUNCTIONAL_LEAD) — its own id
      // (PROMOTION_BOARD_PORTAL_ITEM_ID below), same presentation-only
      // treatment.
      {
        id: "promotion-board-portal",
        label: "Promotion Board Portal",
        path: "/people-ops/promotion/board",
      },
      // A fourth role gate (Role.HR_ADMIN) — its own id
      // (PROMOTION_ADMIN_PORTAL_ITEM_ID below), same presentation-only
      // treatment. Not people-app's generic "admin" capability — see the
      // same reasoning the other three children's own comments give.
      {
        id: "promotion-admin-portal",
        label: "Admin Portal",
        path: "/people-ops/promotion/admin",
      },
      // The one screen two different role gates both reach directly —
      // Role.HR_ADMIN OR Role.FUNCTIONAL_LEAD (unlike every child above,
      // gated on exactly one role each). Its own id
      // (PROMOTION_CYCLE_HISTORY_ITEM_ID below), same presentation-only
      // treatment.
      {
        id: "promotion-cycle-history",
        label: "Promotion Cycle History",
        path: "/people-ops/promotion/cycle-history",
      },
    ],
  },
  // people-app's allowRoles for Employees › All and its reports: admin,
  // Employee View and Resignation — the roles its backend lets read any
  // employee. The pages check the same (PeopleOpsShell access="readAnyEmployee").
  {
    id: "people-all-employees",
    label: "All Employees",
    icon: UsersRoundIcon,
    path: "/people-ops/employees",
    requires: ["admin", "employeeView", "resignation"],
  },
  // Adding employees, as the People App does: one at a time through its
  // wizard, or many from a CSV. Admin only, as the backend has it.
  {
    id: "people-onboarding",
    label: "Onboarding",
    icon: UserPlusIcon,
    alwaysGroup: true,
    children: [
      {
        id: "people-onboarding-single",
        label: "Single",
        path: "/people-ops/onboarding/single",
        requires: ["admin"],
      },
      {
        id: "people-onboarding-bulk",
        label: "Bulk",
        path: "/people-ops/onboarding/bulk",
        requires: ["admin"],
      },
    ],
  },
  // A group, as people-app's Reports is: Active Employees and Resignations.
  {
    id: "people-reports",
    label: "Reports",
    icon: ChartColumnIcon,
    alwaysGroup: true,
    children: [
      {
        id: "people-active-employee-report",
        label: "Active Employees",
        path: "/people-ops/reports/active-employees",
        requires: ["admin", "employeeView", "resignation"],
      },
      {
        id: "people-resignation-report",
        label: "Resignations",
        path: "/people-ops/reports/resignations",
        requires: ["admin", "employeeView", "resignation"],
      },
    ],
  },
  // A group, not a leaf: people-app's Master Data has three screens — Org
  // Structure, Career Functions and Leadership Attributes.
  {
    id: "people-master-data",
    label: "Master Data",
    icon: DatabaseIcon,
    alwaysGroup: true,
    children: [
      {
        id: "people-master-data-org-structure",
        label: "Org Structure",
        path: "/people-ops/master-data/org-structure",
        requires: ["admin"],
      },
      {
        id: "people-master-data-career-functions",
        label: "Career Functions",
        path: "/people-ops/master-data/career-functions",
        requires: ["admin"],
      },
      {
        id: "people-master-data-leadership-attributes",
        label: "Leadership Attributes",
        path: "/people-ops/master-data/leadership-attributes",
        requires: ["admin"],
      },
    ],
  },
  BANKING_ADMIN_SECTION,
  ...(isPreviewEnabled("swagStore") ? [SWAG_STORE_ADMIN_SECTION] : []),
  ...(isPreviewEnabled("rewards") ? [REWARDS_ADMIN_SECTION] : []),
];

/**
 * The Subscriptions rail ids, which the rail must route through
 * `useSubscriptionGate` rather than through `requires`/`caps`.
 *
 * Same role as FINANCE_ITEM_IDS and LEAVE_ITEM_IDS, and here for the same
 * reason: these ids answer to a different backend's Asgardeo groups, so
 * reading them against people-app capabilities would show a People Ops admin
 * an admin screen the subscription service then 403s — and hide it from an
 * actual commute admin who is not a People Ops admin.
 *
 * Written out by hand, NOT derived from a section list. It used to be built by
 * scanning PEOPLE_OPS_SECTIONS for the "people-subscriptions" group, which tied
 * the gate to where the screens happened to sit in the rail: moving one to
 * another perspective dropped its id out of this set, and SideRail then fell
 * through to people-app capabilities — silently skipping the Sri Lanka check
 * and showing the screen to everyone. A gate must not depend on menu placement.
 *
 * Add an id here when a subscription screen is added.
 */
/**
 * Rail ids for screens behind a Colombo-office perk, hidden from everyone else.
 *
 * Location is ORTHOGONAL to role: it is not "which backend decides this", it is
 * "does this benefit exist where you work". So the rail applies it as an AND on
 * top of whichever gate otherwise owns the id, rather than as another branch in
 * that chain — a commute admin outside Sri Lanka still sees nothing.
 *
 * Both a section id and its child ids can appear here. `resolveVisible` runs
 * over sections and children alike, so listing only the parent would leave the
 * child reachable once the parent is expanded.
 *
 * This is the rail only. The backends refuse the calls regardless, and someone
 * who types a URL gets the page's own empty state — same treatment every other
 * rail gate in this file gets.
 */
export const SRI_LANKA_ONLY_ITEM_IDS: ReadonlySet<string> = new Set([
  // Cafeteria — the WSO2 Colombo canteen. Section and its single child.
  "sec-app-menu",
  "menu-home",
  // PickMe Commute and LaaS.
  "people-subscriptions-mine",
  "people-subscriptions-manage",
]);

export const SUBSCRIPTION_ITEM_IDS: ReadonlySet<string> = new Set([
  "people-subscriptions-mine",
  "people-subscriptions-manage",
]);

/**
 * The Lead Portal's own rail id, which the rail must route through
 * useParIsTeamLead rather than through `requires`/`caps` — see the comment
 * on the section itself, above.
 */
export const PAR_LEAD_PORTAL_ITEM_ID = "par-lead-portal";

/** Same idea, for the Admin Portal — gated via useParIsAdmin. */
export const PAR_ADMIN_PORTAL_ITEM_ID = "par-admin-portal";

/**
 * promotion-app's Lead Portal rail id — gated via usePromotionPrivileges
 * (its own Role.LEAD), same reasoning as PAR_LEAD_PORTAL_ITEM_ID above.
 */
export const PROMOTION_LEAD_PORTAL_ITEM_ID = "promotion-lead-portal";

/** Team Promotion History — a separate screen, same Role.LEAD gate. */
export const PROMOTION_TEAM_HISTORY_ITEM_ID = "promotion-team-history";

/** Functional Lead Portal — gated via usePromotionPrivileges' own
 * isFunctionalLead, distinct from the Role.LEAD gate the two ids above use. */
export const PROMOTION_FUNCTIONAL_LEAD_PORTAL_ITEM_ID = "promotion-functional-lead-portal";

/** Promotion Board Portal — gated via usePromotionPrivileges' own
 * isPromotionBoardMember, distinct from the two gates above. */
export const PROMOTION_BOARD_PORTAL_ITEM_ID = "promotion-board-portal";

/** Admin Portal — gated via usePromotionPrivileges' own isHrAdmin, distinct
 * from every gate above. */
export const PROMOTION_ADMIN_PORTAL_ITEM_ID = "promotion-admin-portal";

/** Promotion Cycle History — gated via isHrAdmin OR isFunctionalLead,
 * the only two-role gate among the Promotion section's children. */
export const PROMOTION_CYCLE_HISTORY_ITEM_ID = "promotion-cycle-history";

// Marketing Ops. Built from the registry now so the rail is ready, but the
// perspective itself stays locked (`access: false` below) until Phase 1
// (Utilities) lands — see "My Findings Marketing Ops.md" in the repo root.
//
// Note the two-layer gating here, which differs from every other perspective:
// the `requires` values these sections carry speak One WSO2's capability
// vocabulary, but the real decision is made by useMarketingOpsGate against the
// Marketing Ops backend's own /api/me. Whatever renders these sections must ask
// that gate, not just read `requires`.
//
// The Marketing Calendar leads the rail, then ISAC. ISAC is NOT in
// MARKETING_OPS_APPS, deliberately: that registry is the set of operations this
// webapp implements, and every item in it resolves to a route we own. ISAC is a separate application that One WSO2 only
// points at, so it belongs here — where the rail is assembled — rather than in a
// registry that also feeds the overview page's cards and the capability gate.
//
// It is omitted entirely when its URL isn't configured. A rail item that goes
// nowhere is worse than one that isn't there.
//
// The exception is the `isac` preview flag: while it is on, ISAC's screens are
// hosted here, ISAC IS in MARKETING_OPS_APPS (right after the calendar, where
// the link sat), and the link below is dropped.
const MARKETING_OPS_APP_SECTIONS = appsToSections(MARKETING_OPS_APPS);
const isMarketingCalendar = (section: PerspectiveSection) => section.id === "sec-app-marketing-calendar";
const MARKETING_OPS_SECTIONS: PerspectiveSection[] = [
  ...MARKETING_OPS_APP_SECTIONS.filter(isMarketingCalendar),
  // Replaced by the hosted ISAC group (MARKETING_OPS_APPS) while the `isac`
  // preview flag is on, so the rail never offers both.
  ...(isIsacConfigured() && !isPreviewEnabled("isac")
    ? [{ id: "mops-isac", label: "ISAC", icon: SatelliteDishIcon, externalUrl: isacUrl }]
    : []),
  ...MARKETING_OPS_APP_SECTIONS.filter((section) => !isMarketingCalendar(section)),
];

// The Me home landing. The landing page itself already is the ported
// people-app "Me" profile view (General/Personal/Emergency/Connected, see
// features/my/pages/MyProfilePage) — no separate "Profile" rail entry
// needed for it. My Team is people-app's lead-only My Team, ported (see
// features/my/my-team). Then the apps that
// live here — things an employee does (and, for a lead/finance-approver
// subset of items, approves) for themself or their team, as opposed to
// People Ops' HR-team tools: Leave, then the digiops-finance claim apps
// (OPD/credit-card/expense — moved in from the retired Finance persona).
const ME_SECTIONS: PerspectiveSection[] = [
  { id: "me-my-team", label: "My Team", icon: UsersRoundIcon, path: "/me/my-team", requires: ["lead"] },
  // Opting yourself in and out is something you do for yourself, so it sits
  // under Me. Managing it on someone else's behalf is an HR action and stays
  // under People Ops.
  //
  // Still gated by SUBSCRIPTION_ITEM_IDS below — that set is written out by
  // hand precisely so an item can move between perspectives without losing its
  // gate. Sri-Lanka-only, like the manage screen: both services are a Colombo
  // office perk.
  {
    id: "people-subscriptions-mine",
    label: "My Subscriptions",
    icon: TicketIcon,
    path: "/me/subscriptions",
  },
  ...appsToSections(ME_APPS),
  ...appsToSections(ME_FINANCE_APPS),
  // The person's own trips, passport and visas, and allocations, as top-level
  // rows like Leave and Claims, only while the Engagement App backend URL is set.
  ...(isEngagementAppBackendConfigured()
    ? MY_ENGAGEMENT_APPS.flatMap((app) =>
        app.items.map(({ id, label, icon, requires, path, keywords }) => ({ id, label, icon, requires, path, keywords })),
      )
    : []),
  // par-app's employee portal.
  ...appsToSections(ME_PAR_APPS),
  // promotion-app's employee portal.
  ...appsToSections(ME_PROMOTION_APPS),
  // Procurement: raising a purchase request is something any employee does.
  ...appsToSections(PROCUREMENT_APPS),
];

// Amplify — employees share official WSO2 LinkedIn posts and earn points;
// PO and Marketing register those posts. Phase 1 screens only (see
// docs/requirements "Phase 1 - WSO2 Amplify User Experience").
//
// New Post and Current Posts are for the ONE_WSO2_AMPLIFY_BACKEND_URL
// backend's CAN_CAMPAIGN grant only (GET /me) — see useAmplifyEditorAccess
// and AmplifyEditorRoute. Everyone else neither sees the rows nor opens the
// routes.
export const AMPLIFY_CELEBRATE_PATH = "/amplify/celebrate";
// My points & Coins: every employee's own points, Coins and activity (open
// like Celebrate; Points & corrections at /amplify/points is the PO team's).
export const AMPLIFY_MY_POINTS_PATH = "/amplify/my-points";
export const AMPLIFY_MY_POINTS_ITEM_ID = "amplify-my-points";
export const AMPLIFY_NEW_POST_PATH = "/amplify/new-post";
export const AMPLIFY_CURRENT_POSTS_PATH = "/amplify/current-posts";
export const AMPLIFY_NEW_POST_ITEM_ID = "amplify-new-post";
export const AMPLIFY_CURRENT_POSTS_ITEM_ID = "amplify-current-posts";
// Past Leaderboards: a closed month's final company board, for the backend's
// CAN_ADMIN grant only (GET /me) — see useAmplifyCanAdminAccess and
// AmplifyCanAdminRoute. Everyone else neither sees the row nor opens the route.
export const AMPLIFY_PAST_LEADERBOARDS_PATH = "/amplify/past-leaderboards";
export const AMPLIFY_PAST_LEADERBOARDS_ITEM_ID = "amplify-past-leaderboards";
export const AMPLIFY_CAN_ADMIN_ITEM_IDS: ReadonlySet<string> = new Set([AMPLIFY_PAST_LEADERBOARDS_ITEM_ID]);
export const AMPLIFY_EDITOR_ITEM_IDS: ReadonlySet<string> = new Set([
  AMPLIFY_NEW_POST_ITEM_ID,
  AMPLIFY_CURRENT_POSTS_ITEM_ID,
]);

// Dashboarding: boards for anyone the ONE_WSO2_AMPLIFY_BACKEND_URL backend
// grants CAN_DASHBOARD (by default PO, Marketing, SLT and Admin). A plain
// employee neither sees the group nor opens the routes — see
// useAmplifyDashboardAccess and AmplifyDashboardRoute. At A Glance comes first.
export const AMPLIFY_DASHBOARDS_PATH = "/amplify/dashboards";
export const AMPLIFY_DASHBOARD_GLANCE_PATH = `${AMPLIFY_DASHBOARDS_PATH}/glance`;
export const AMPLIFY_DASHBOARD_OPERATIONS_PATH = `${AMPLIFY_DASHBOARDS_PATH}/operations`;
export const AMPLIFY_DASHBOARD_POSTS_PATH = `${AMPLIFY_DASHBOARDS_PATH}/posts`;
export const AMPLIFY_DASHBOARD_PARTICIPATION_PATH = `${AMPLIFY_DASHBOARDS_PATH}/participation`;
export const AMPLIFY_DASHBOARD_SCORECARD_PATH = `${AMPLIFY_DASHBOARDS_PATH}/scorecard`;
export const AMPLIFY_DASHBOARD_INFLUENCE_PATH = `${AMPLIFY_DASHBOARDS_PATH}/influence`;
const AMPLIFY_DASHBOARD_INFLUENCE_ID = "amplify-dashboard-influence";
export const AMPLIFY_DASHBOARDING_GROUP_ID = "amplify-dashboarding";

const AMPLIFY_DASHBOARD_SECTIONS: PerspectiveSection[] = [
  { id: "amplify-dashboard-glance", label: "At A Glance", icon: EyeIcon, path: AMPLIFY_DASHBOARD_GLANCE_PATH },
  { id: "amplify-dashboard-operations", label: "Operations", icon: ActivityIcon, path: AMPLIFY_DASHBOARD_OPERATIONS_PATH },
  { id: "amplify-dashboard-posts", label: "Post Performance", icon: ChartColumnIcon, path: AMPLIFY_DASHBOARD_POSTS_PATH },
  { id: "amplify-dashboard-participation", label: "Participation", icon: UsersIcon, path: AMPLIFY_DASHBOARD_PARTICIPATION_PATH },
  { id: "amplify-dashboard-scorecard", label: "Scorecard", icon: GaugeIcon, path: AMPLIFY_DASHBOARD_SCORECARD_PATH },
  // How people heard about Amplify (#2576), behind the `amplifyReferral` (or `amplifyPhase3`) flag.
  ...amplifyReferralRows([
    { id: AMPLIFY_DASHBOARD_INFLUENCE_ID, label: "Influence", icon: UserPlusIcon, path: AMPLIFY_DASHBOARD_INFLUENCE_PATH },
  ]),
];
export const AMPLIFY_DASHBOARD_ITEM_IDS: ReadonlySet<string> = new Set([
  ...AMPLIFY_DASHBOARD_SECTIONS.map((s) => s.id),
  AMPLIFY_DASHBOARD_INFLUENCE_ID,
]);

// The PO team's screens, each behind its own amplify-api grant (GET /me) — see
// useAmplifyPointsAccess, useAmplifyAdminAccess and AmplifyGrantRoute. Points &
// corrections needs CAN_ADJUST_POINTS, and Amplify Admin CAN_POINT_RULES or
// CAN_ADMIN (each of its sections checks its own).
export const AMPLIFY_POINTS_PATH = "/amplify/points";
export const AMPLIFY_ADMIN_PATH = "/amplify/admin";
export const AMPLIFY_POINTS_ITEM_ID = "amplify-points";
export const AMPLIFY_ADMIN_ITEM_ID = "amplify-admin";

// The phase 2-4 rows, held behind the `amplifyPhase3` preview flag until their
// go-live: without it Amplify's rail is phase 1's. App.tsx holds their routes
// back the same way.
function amplifyPhase3Rows(rows: PerspectiveSection[]): PerspectiveSection[] {
  return isPreviewEnabled("amplifyPhase3") ? rows : [];
}

// The referral rows (#2576), released ahead of phases 2-4 with the
// `amplifyReferral` flag; `amplifyPhase3` shows them too.
function amplifyReferralRows(rows: PerspectiveSection[]): PerspectiveSection[] {
  return isPreviewEnabled("amplifyReferral") || isPreviewEnabled("amplifyPhase3") ? rows : [];
}

// Celebrate and the editor rows stay flat, like Knowledge: the rail is always
// open on Amplify's screens. Dashboarding is the one collapsible group.
const AMPLIFY_SECTIONS: PerspectiveSection[] = [
  { id: "amplify-celebrate", label: "Celebrate", icon: TrophyIcon, path: AMPLIFY_CELEBRATE_PATH },
  ...amplifyPhase3Rows([
    { id: AMPLIFY_MY_POINTS_ITEM_ID, label: "My points & Coins", icon: WalletIcon, path: AMPLIFY_MY_POINTS_PATH },
  ]),
  { id: AMPLIFY_NEW_POST_ITEM_ID, label: "New Post", icon: CirclePlusIcon, path: AMPLIFY_NEW_POST_PATH },
  { id: AMPLIFY_CURRENT_POSTS_ITEM_ID, label: "Current Posts", icon: Volume2Icon, path: AMPLIFY_CURRENT_POSTS_PATH },
  ...amplifyPhase3Rows([
    { id: AMPLIFY_POINTS_ITEM_ID, label: "Points & corrections", icon: CoinsIcon, path: AMPLIFY_POINTS_PATH },
  ]),
  {
    id: AMPLIFY_PAST_LEADERBOARDS_ITEM_ID,
    label: "Past Leaderboards",
    icon: HistoryIcon,
    path: AMPLIFY_PAST_LEADERBOARDS_PATH,
  },
  {
    id: AMPLIFY_DASHBOARDING_GROUP_ID,
    label: "Dashboarding",
    icon: LayoutDashboardIcon,
    alwaysGroup: true,
    children: AMPLIFY_DASHBOARD_SECTIONS,
  },
  ...amplifyPhase3Rows([{ id: AMPLIFY_ADMIN_ITEM_ID, label: "Amplify Admin", icon: SettingsIcon, path: AMPLIFY_ADMIN_PATH }]),
];

// Swag Store's shop rows: flat leaves, open to every employee. Categories are
// chips on the Shop page rather than rows here, because the rail shows one
// level and its labels are plain strings.
const SWAG_STORE_SHOP_SECTIONS: PerspectiveSection[] = [
  { id: "swag-store-shop", label: "Shop", icon: ShoppingBagIcon, path: swagStorePaths.shop },
  { id: "swag-store-cart", label: "Cart", icon: ShoppingCartIcon, path: swagStorePaths.cart },
  { id: "swag-store-orders", label: "Orders", icon: PackageIcon, path: swagStorePaths.orders },
  { id: "swag-store-alerts", label: "Alerts", icon: BellIcon, path: swagStorePaths.alerts },
];

// Rewards' rows: flat leaves, open to every employee. The claim form sits under
// My Claims' path, and the rail marks the deepest row that owns the URL, so New
// Claim is selected on /rewards/claims/new and My Claims on every other claim URL.
const REWARDS_SECTIONS: PerspectiveSection[] = [
  { id: "rewards-activities", label: "Activities", icon: ListIcon, path: rewardsPaths.activities },
  { id: "rewards-new-claim", label: "New Claim", icon: CirclePlusIcon, path: rewardsPaths.newClaim() },
  { id: "rewards-claims", label: "My Claims", icon: ClipboardCheckIcon, path: rewardsPaths.claims() },
];

// Knowledge's one item so far. Its own perspective (not nested under Me)
// since "a company-wide learnings feed" is a destination in its own right,
// not a personal-portal item — see `knowledge` in PERSPECTIVES below.
const KNOWLEDGE_SECTIONS: PerspectiveSection[] = [
  { id: "knowledge-today-i-learned", label: "Today I Learned", icon: LightbulbIcon, path: "/knowledge/today-i-learned" },
];

// UMT, an app inside the Engineering perspective (see `engineering` in
// PERSPECTIVES below). A group like Product Download Stats beside it, with its
// dashboard as the first row: Engineering forwards to its first item, so the
// rail has no perspective-level Overview row that could stand in for it.
const UMT_SECTION: PerspectiveSection = {
  id: "engineering-umt",
  label: "UMT",
  icon: RefreshCw,
  alwaysGroup: true,
  children: [
    { id: "umt-overview", label: "Overview", icon: LayoutDashboard, path: UMT_PATH },
    { id: "umt-updates", label: "Updates", icon: ArrowBigUpDash, path: umtPaths.updates },
    // Admin-only. `requires` speaks One WSO2's own capabilities, which have
    // nothing to do with the roles the UMT backend (ONE_WSO2_UMT_BACKEND_URL)
    // assigns — so this is filtered by UMT_ADMIN_ITEM_IDS below instead, the
    // same way Finance/Leave/Subscriptions items are (see the comment above
    // SUBSCRIPTION_ITEM_IDS).
    { id: "umt-products", label: "Products", icon: BoxIcon, path: umtPaths.products },
    { id: "umt-release-chunks", label: "Release Chunks", icon: LucideLayoutGrid, path: umtPaths.releaseChunks },
    { id: "umt-statistics", label: "Statistics", icon: BarChart3, path: umtPaths.statistics },
    // Opens the documentation site in a new tab. The address is UMT backend
    // configuration (/update/documentation), not a build-time value, so the
    // row runs an action that reads it at click time.
    { id: UMT_DOCUMENTATION_ITEM_ID, label: "Documentation", icon: Book, onSelect: openUmtDocumentation, opensInNewTab: true },
  ],
};

/**
 * UMT rail ids whose visibility must be decided by UMT's own /update/user-info
 * roles, not the people-app capability vocabulary `requires` speaks — the same
 * shape of problem as SUBSCRIPTION_ITEM_IDS/FINANCE_ITEM_IDS/LEAVE_ITEM_IDS
 * above. Product Management is UMT_ADMIN-only; reading that against people-app
 * capabilities would show it to a people-app admin who isn't a UMT admin, and
 * hide it from a UMT admin who isn't one. Whatever renders these sections must
 * ask useUmtGate directly rather than reading `requires` for them.
 */
export const UMT_ADMIN_ITEM_IDS: ReadonlySet<string> = new Set(["umt-products"]);

/**
 * Every UMT rail id, the group included. UMT's own roles decide all of them
 * (see umtVisibility), so someone in Engineering with no UMT role does not see
 * the group — the same way MIS, Due Diligence and CadO2 hide from callers their
 * backends grant nothing.
 */
export const UMT_ITEM_IDS: ReadonlySet<string> = new Set([
  UMT_SECTION.id,
  ...(UMT_SECTION.children ?? []).map((child) => child.id),
]);
// Sales's rail: Opportunities first, where an account manager lands; Echo, the call
// recordings, as a group of its one screen (Calls); Sales Pitstop's Library; and CadO2
// while its flag is on.
//
// One row per Opportunity with its MEDDPICC state, beside the calls it came from. A row of
// its own rather than one of Echo's screens: Echo is the recordings, and a deal is worked
// from here. Served by the MEDDPICC backend (ONE_WSO2_ECHO_BACKEND_URL) rather than the
// calls' (ONE_WSO2_REVOPS_BACKEND_URL), but gated like Calls: it is the same sales team,
// and the rail already has ONE_WSO2_REVOPS_BACKEND_URL's answer.
const SALES_OPPORTUNITIES_ROW: PerspectiveSection = {
  id: "sales-deals",
  label: "Opportunities",
  icon: HandshakeIcon,
  path: "/sales/deals",
};
/** Identifies the admin-only Echo stats rail row. */
export const SALES_ECHO_STATS_ITEM_ID = "sales-echo-stats";

// The calls Echo recorded, with their transcripts and notes. The id is an internal key and does
// not need to match the label.
const SALES_CALLS_ROW: PerspectiveSection = {
  id: "sales-meetings",
  label: "Calls",
  icon: VideoIcon,
  path: "/sales/meetings",
};

// Echo's own numbers, for Sales admins.
const SALES_ECHO_STATS_ROW: PerspectiveSection = {
  id: SALES_ECHO_STATS_ITEM_ID,
  label: "Stats",
  icon: BarChart3,
  path: ECHO_STATS_PATH,
};

// Echo: the calls it recorded, with their transcripts and notes, and, for admins, its stats.
// A group even with one screen, so the rail names both the product and the screen, as Sales
// Pitstop's does.
const SALES_ECHO_SECTION: PerspectiveSection = {
  id: "sales-echo",
  label: "Echo",
  icon: EchoLogoIcon,
  alwaysGroup: true,
  children: [SALES_CALLS_ROW, SALES_ECHO_STATS_ROW],
};

// Where Sales opens while the `salesDashboard` flag is on. No `requires` and not in
// SALES_ITEM_IDS: the overview is for everyone who can open Sales, and each of its sections
// asks its own backend what the caller may see.
const SALES_DASHBOARD_ROW: PerspectiveSection = {
  id: "sales-dashboard",
  label: "Overview",
  icon: LayoutDashboardIcon,
  path: SALES_OVERVIEW_PATH,
};

// Echo's group while the `salesDashboard` flag is on: Calls and, for admins, its numbers, which
// this menu calls Insights. Opportunities is a row of its own above it. The ids are the ones the
// group and its rows always had, so the Sales gate still decides all of them.
const SALES_ECHO_INSIGHTS_ROW: PerspectiveSection = { ...SALES_ECHO_STATS_ROW, label: "Insights" };
const SALES_ECHO_GROUP: PerspectiveSection = {
  ...SALES_ECHO_SECTION,
  children: [SALES_CALLS_ROW, SALES_ECHO_INSIGHTS_ROW],
};

// Flight Deck's Library: Smart Search over Flight Deck's content. No `requires`, and not in
// SALES_ITEM_IDS: it is not gated by the ONE_WSO2_REVOPS_BACKEND_URL backend that gates Calls and
// Deals. The ONE_WSO2_SMART_SEARCH_BACKEND_URL backend decides what each caller may see. A group even
// with one screen, so the rail names both the product and the screen.
const SALES_FLIGHT_DECK_BASE: PerspectiveSection = {
  id: "sales-flight-deck",
  label: "Flight Deck",
  icon: SalesFlightDeckLogoIcon,
  alwaysGroup: true,
  children: [
    { id: "sales-flight-deck-home", label: "Home", icon: HouseIcon, path: SALES_FLIGHT_DECK_HOME_PATH },
    { id: "sales-flight-deck-library", label: "Library", icon: LibraryIcon, path: SALES_FLIGHT_DECK_LIBRARY_PATH },
    { id: "sales-library", label: "AI Wingman", icon: BookOpenIcon, path: SMART_SEARCH_LIBRARY_PATH },
  ],
};

// With the `salesDashboard` flag on, Flight Deck's Insights and Admin are rows of its own group
// rather than a separate Admin Panel group. Admin opens the editor; the editor and the Smart
// Search index are screens beneath its address. Who sees each is still the Flight Deck admin gate.
const SALES_FLIGHT_DECK_WITH_ADMIN: PerspectiveSection = {
  ...SALES_FLIGHT_DECK_BASE,
  children: [
    ...(SALES_FLIGHT_DECK_BASE.children ?? []),
    { id: FLIGHT_DECK_INSIGHTS_ID, label: "Insights", icon: ChartColumnIcon, path: SALES_ADMIN_INSIGHTS_PATH },
    { id: FLIGHT_DECK_ADMIN_ROW_ID, label: "Admin", icon: SettingsIcon, path: SALES_ADMIN_PATH },
  ],
};

// Sales Pitstop's Library, as it was before Flight Deck: AI Wingman in a group, with a row for the Sales Pitstop app when its address is set. Shown while the `flightDeck` flag is off.
const SALES_PITSTOP_SECTION: PerspectiveSection = {
  id: "sales-pitstop",
  label: "Sales Pitstop",
  icon: SalesFlightDeckLogoIcon,
  alwaysGroup: true,
  children: [
    { id: "sales-library", label: "AI Wingman", icon: BookOpenIcon, path: SMART_SEARCH_LIBRARY_PATH },
    ...otherAppRow("sales-pitstop"),
  ],
};

// Admin group for Flight Deck's admins; the backend decides who is one (the `flight-deck-admin` adapter).
const SALES_ENABLEMENT_SECTION: PerspectiveSection = {
  id: FLIGHT_DECK_ADMIN_GROUP_ID,
  label: "Admin Panel",
  icon: SettingsIcon,
  alwaysGroup: true,
  children: [
    { id: FLIGHT_DECK_EDITOR_ID, label: "Flight Deck Editor", icon: LayoutDashboardIcon, path: SALES_ADMIN_EDITOR_PATH },
    { id: FLIGHT_DECK_SEARCH_INDEX_ID, label: "Smart Search Index", icon: DatabaseIcon, path: SALES_ADMIN_SEARCH_INDEX_PATH },
    { id: FLIGHT_DECK_INSIGHTS_ID, label: "Insights", icon: ChartColumnIcon, path: SALES_ADMIN_INSIGHTS_PATH },
  ],
};

// CadO2 answers to its own backend (CADO2_ITEM_IDS, the `cado2` adapter).
// With the flag off the group doesn't exist, so nothing asks that backend.
// Its group shows CADO2's own logo, as Echo's does (D101).
const cado2Sections = (): PerspectiveSection[] =>
  isPreviewEnabled("quickquote") ? appsToSections(CADO2_APPS).map((s) => ({ ...s, icon: Cado2LogoIcon })) : [];

const SALES_SECTIONS: PerspectiveSection[] = isPreviewEnabled("salesDashboard")
  ? [
      // Overview, Opportunities, Echo, Flight Deck, then CadO2 (below).
      SALES_DASHBOARD_ROW,
      SALES_OPPORTUNITIES_ROW,
      SALES_ECHO_GROUP,
      ...(isPreviewEnabled("flightDeck") ? [SALES_FLIGHT_DECK_WITH_ADMIN] : [SALES_PITSTOP_SECTION]),
      ...cado2Sections(),
    ]
  : [
      SALES_OPPORTUNITIES_ROW,
      SALES_ECHO_SECTION,
      ...(isPreviewEnabled("flightDeck") ? [SALES_FLIGHT_DECK_BASE, SALES_ENABLEMENT_SECTION] : [SALES_PITSTOP_SECTION]),
      ...cado2Sections(),
    ];

/**
 * Sales rail ids, which the rail must route through useSalesRailGate rather than `requires`
 * -- the same shape as SECURITY_ITEM_IDS. Access is decided by the meet-app backend's own
 * groups, so the only way to know a caller has none is its 403; until this gate existed the
 * Echo row stayed in the rail beside a "Nothing here for you yet" card.
 *
 * The Echo group is here as well as its screens, the way UMT_ITEM_IDS carries its group: an
 * id no adapter claims falls through to the capability check, and a group with no `requires`
 * would pass it for everyone.
 *
 * Opportunities and Echo's rows (the same ids whichever shape the rail has): CadO2's rows sit in the same perspective but belong to its
 * own adapter, and two adapters claiming one id is a test failure (claimConflicts).
 */
export const SALES_ITEM_IDS: ReadonlySet<string> = new Set([
  SALES_OPPORTUNITIES_ROW.id,
  SALES_ECHO_SECTION.id,
  ...(SALES_ECHO_SECTION.children ?? []).map((child) => child.id),
]);

export interface PerspectiveDef {
  key: string;
  label: string;
  icon: LucideIcon;
  access: boolean;
  path?: string; // route path (undefined for locked perspectives)
  /**
   * True when the contents are gated by a backend OUTSIDE this app's capability
   * model, so `access: true` does not mean "every signed-in user can use this".
   *
   * `access` answers "is it built"; this answers "is it usable by whoever is
   * looking". The distinction matters wherever a user is sent somewhere WITHOUT
   * clicking it — the landing page. Choosing to open a perspective and finding
   * an authorization notice is legible; being dropped on one at login is not.
   * Surfaces the user drives (the rail, the launcher, favourites) keep showing
   * these, because the gate's own message is the right answer there.
   */
  externallyGated?: boolean;
  /**
   * Set when the perspective is a separate application this webapp only points
   * at. Its launcher tile opens the URL in a new tab instead of routing, and it
   * carries no `path` — so `reachablePerspectives` excludes it, and it can be
   * neither a landing choice nor a favourite. Both would be shortcuts to
   * somewhere this app cannot take you.
   */
  externalUrl?: string;
  /**
   * True when this perspective has no overview of its own worth stopping on,
   * so its landing route forwards you to the first rail item you can actually
   * see. Someone who can see none is told so there, in a sentence.
   *
   * These perspectives' overviews had become a tile per rail item — a second,
   * hand-maintained copy of the menu two feet to its right, which the rail says
   * better and which drifted out of step with the registry every time an item
   * was added. So the Overview row is dropped from the rail for these too: a
   * row that only bounces you somewhere else is not a destination.
   *
   * The ROUTE stays either way. Switching perspective navigates to `path`, and
   * it is the one place someone with nothing here can be told that.
   *
   * Me is the one perspective that does not carry this: its landing is the
   * person's own profile, which is a page someone stops and reads.
   */
  forwardsToFirstItem?: boolean;
  sections?: PerspectiveSection[];
}

export const PERSPECTIVES: readonly PerspectiveDef[] = [
  // "Apps" (persona areas, locked or unlocked). Order here is the order
  // shown in the waffle's Apps group.
  {
    key: "people",
    label: "People Ops",
    icon: UsersIcon,
    access: true,
    path: "/people-ops",
    forwardsToFirstItem: true,
    sections: [...PEOPLE_OPS_SECTIONS, ...otherAppsSections("people")],
  },
  // Submitting a claim and looking up your own stay under Me (see ME_SECTIONS)
  // — those are things you do for yourself. Deciding other people's claims is
  // not, so it lives here. Its rail entry is gated by the three claim backends'
  // own rules, not by `requires`; see features/finance/api/useFinanceGate.
  {
    key: "finance",
    label: "Finance",
    icon: WalletIcon,
    access: true,
    path: "/finance",
    forwardsToFirstItem: true,
    sections: [
      // Overview first: what the numbers say comes before the work of acting on
      // them, and it is the screen finance opens the perspective to read.
      ...appsToSections(FINANCE_OVERVIEW_APPS),
      {
        id: "claim-approval",
        label: "Claim Approval",
        icon: CheckCheckIcon,
        path: CLAIM_APPROVAL_PATH,
      },
      // Credit card lives here rather than under Me because a corporate card is
      // not something everyone has — unlike leave or claims, it is not part of
      // the set every employee needs.
      ...appsToSections(FINANCE_PERSPECTIVE_APPS),
      // Engagement App (engagements, allocations and travel), only while
      // ONE_WSO2_ENGAGEMENT_APP_BACKEND_URL is set. Gated on the Engagement App
      // Backend's own privileges, not `requires` — see useEngagementRailGate.
      ...(isEngagementAppBackendConfigured() ? appsToSections(ENGAGEMENT_APPS) : []),
      // Due Diligence — also surfaced under Legal (see the `legal` perspective
      // below). ONE registry (DUE_DILIGENCE_APPS), included in both places, so
      // the two rails can't drift. Gated on the due-diligence backend's own
      // roles, not the coarse capability model — see useDueDiligenceGate and
      // its dispatch in SideRail.
      ...appsToSections(DUE_DILIGENCE_APPS),
      // Banking's admin/lead screens — also surfaced under People Ops (see
      // BANKING_ADMIN_SECTION above). Same object, included in both places,
      // so the two rails can't drift.
      BANKING_ADMIN_SECTION,
      // Finance MIS reports company-wide revenue. It sits under Finance.
      // Gated on the MIS ARR backend's own privileges, not on `requires` —
      // see useMisGate. Privilege 987 is also this app's PRIVILEGE.EMPLOYEE,
      // so reading one for the other would show company revenue to everyone.
      ...appsToSections(MIS_APPS),
      // Master Data last, under everything else. It is reference data an
      // administrator edits occasionally — subsidiaries, departments, expense
      // types, the card register — not a screen anyone opens to do their day's
      // work, and the rail reads top to bottom in roughly that order. It is
      // also the only group here that most readers never see at all, so
      // keeping it off the path to the screens they do use costs them nothing.
      ...appsToSections(FINANCE_MASTER_DATA_APPS),
      ...otherAppsSections("finance"),
    ],
  },
  // Legal. Currently just a second entry point into Due Diligence (see the
  // `finance` perspective above) — the same registry, included here too, so
  // both rails show the identical set of screens and can't drift apart.
  // `externallyGated: true` for the same reason Marketing Ops carries it:
  // `access: true` only means the perspective is built, not that everyone who
  // opens it can use what's inside — see useDueDiligenceGate.
  // Procurement: the team that assigns and handles approved purchase requests.
  // Everyone else raises and tracks requests under Me. `externallyGated`
  // because who belongs to the team is the backend's own role, read from its
  // /me -- see useProcurementRailGate.
  {
    key: "procurement",
    label: "Procurement",
    icon: PackageIcon,
    access: true,
    externallyGated: true,
    forwardsToFirstItem: true,
    path: "/procurement",
    sections: appsToSections(PROCUREMENT_TEAM_APPS),
  },
  {
    key: "legal",
    label: "Legal",
    icon: ScaleIcon,
    externallyGated: true,
    access: true,
    path: "/legal",
    forwardsToFirstItem: true,
    sections: [
      ...(isPreviewEnabled("nda")
        ? [
            {
              id: "legal-nda",
              label: "NDA",
              icon: FileSignatureIcon,
              path: "/legal/nda",
            },
          ]
        : []),
      ...appsToSections(DUE_DILIGENCE_APPS),
    ],
  },
  // Novera, the digital assistant, as an app like Legal or People Ops. Only New
  // chat is listed here: while Novera is open, the rail shows New chat and this
  // account's saved chats grouped by day instead, built at runtime by
  // useNoveraRail (features/novera/useNoveraRail.ts).
  {
    key: NOVERA_PERSPECTIVE_KEY,
    label: "Novera",
    icon: SparklesIcon,
    access: true,
    path: NOVERA_PATH,
    forwardsToFirstItem: true,
    sections: [NOVERA_NEW_CHAT_SECTION],
  },
  // Customer Success — the CSM portal and the CS team's own sites, all of which
  // live outside One WSO2 (the CSM portal used to be a launcher tile of its own).
  // Every row is a link that opens in a new tab, so the landing lists them
  // rather than forwarding (it has nothing in-app to forward to). Offered only
  // once at least one of them has an address.
  {
    key: "customer-success",
    label: "Customer Success",
    icon: HeartHandshakeIcon,
    access: otherAppsSections("customer-success").length > 0,
    path: "/customer-success",
    // With CSM loaded inside One WSO2, Customer Success opens on CSM (its first
    // rail row) and has no Overview. Otherwise every row is a link out, so the
    // overview of those links stays.
    forwardsToFirstItem: connectedEmbeddedApps.some((app) => app.perspective === "customer-success"),
    sections: otherAppsSections("customer-success"),
  },
  // Sales — auto-recorded meetings. One screen so far: the meeting history
  // ported from meet-app. Create Meeting stayed behind (scheduling happens in
  // the calendar add-on) and the analytics dashboard was out of scope.
  //
  // `externallyGated` because access is decided by the meet-app backend's own
  // privileges (ADMIN 762 / TEAM 987), not by One WSO2's four capabilities: a
  // signed-in user who is in neither group gets a 403 on every endpoint. That
  // flag is what keeps someone from being LANDED here at sign-in only to meet
  // an authorization notice — the rail and launcher still show it, where the
  // notice is the right answer.
  //
  // `access: true` regardless of whether the backend URL is set, unlike CSM
  // just above. The difference is that CSM is somewhere else — with no URL its
  // tile could only ever be a link to nowhere — whereas Sales is a page we host,
  // and that page explains its own not-connected state. Menu is the precedent:
  // it stays in the rail unconfigured and says what is missing, which is how an
  // operator finds out a key is unset. Hiding it instead would make a missing
  // config indistinguishable from a feature that was never built.
  //
  // `isSalesBackendConfigured` is still imported and used by the page itself; it
  // just doesn't decide visibility.
  {
    key: "sales",
    label: "Sales",
    icon: RadioIcon,
    access: true,
    externallyGated: true,
    forwardsToFirstItem: true,
    path: "/sales",
    sections: [...SALES_SECTIONS, ...otherAppsSections("sales")],
  },
  // Knowledge, so far just Today I Learned's feed. Its own perspective rather
  // than nested under Me or People Ops: a company-wide feed is a destination
  // in its own right, same reasoning as Sales/Marketing Ops getting their own
  // waffle tile instead of living under an existing one.
  {
    key: "knowledge",
    label: "Knowledge",
    icon: BookOpenIcon,
    access: true,
    path: "/knowledge",
    forwardsToFirstItem: true,
    sections: KNOWLEDGE_SECTIONS,
  },
  // Amplify, held behind its preview flag until the phase 1 pilot. Its landing
  // forwards to Celebrate, the first row everyone can see.
  ...(isPreviewEnabled("amplify")
    ? [
        {
          key: "amplify",
          label: "Amplify",
          icon: TrophyIcon,
          access: true,
          path: "/amplify",
          forwardsToFirstItem: true,
          sections: AMPLIFY_SECTIONS,
        },
      ]
    : []),
  // Swag Store, held behind its preview flag until the pilot. The top-bar
  // button opens it too. `forwardsToFirstItem` drops the Overview row: the
  // landing route is the Shop page itself, which is the first row.
  ...(isPreviewEnabled("swagStore")
    ? [
        {
          key: "store",
          label: "Swag Store",
          icon: ShoppingBagIcon,
          access: true,
          path: swagStorePaths.shop,
          forwardsToFirstItem: true,
          sections: SWAG_STORE_SHOP_SECTIONS,
        },
      ]
    : []),
  // Rewards, held behind its preview flag until its first milestone is done.
  // Its landing forwards to Activities, the first row.
  ...(isPreviewEnabled("rewards")
    ? [
        {
          key: "rewards",
          label: "Rewards",
          icon: AwardIcon,
          access: true,
          path: rewardsPaths.root,
          forwardsToFirstItem: true,
          sections: REWARDS_SECTIONS,
        },
      ]
    : []),
  // Download Stats is the first engineering tool (ADR 0001). It is not under
  // Infra Portal: Infra is GitHub administration, and this is release
  // downloads, package downloads, and repository stats. It is an app inside
  // the perspective the way MIS is inside Finance — its own registry
  // (downloadStatsApps.ts), one rail row, screens in a tab bar — because its
  // Admin screen is gated by the Download Stats API's own user-info, not by
  // `requires`. UMT is the second app. Engineering itself is shipped.
  {
    key: "engineering",
    label: "Engineering",
    icon: BarChart3,
    access: true,
    path: "/engineering",
    forwardsToFirstItem: true,
    sections: [
      ...appsToSections(DOWNLOAD_STATS_APPS),
      UMT_SECTION,
      ...otherAppsSections("engineering"),
    ],
  },
  {
    // The key and path stay "infra" while the label is "Digital Operations",
    // for the same reason as Security's: the key threads through the route
    // prefix, every item id, the gate and the colour.
    key: "infra",
    label: "Digital Operations",
    icon: ServerIcon,
    access: true,
    path: "/infra",
    externallyGated: true,
    forwardsToFirstItem: true,
    sections: [...appsToSections(INFRA_APPS), ...otherAppsSections("infra")],
  },
  // Marketing Ops — UNLOCKED. Ported so far: Utilities (UTM + Asset Name
  // generators and their Marketing Admin panels) and Ad Campaigns → Analytics.
  // Still in Marketing Ops itself: Email Workbench, Events, CRM Upload — those
  // show on the overview as cards marked "not here yet".
  //
  // Two non-obvious things about this entry:
  //  - `access` controls whether the WAFFLE offers the perspective; `path` is
  //    what lets PerspectiveProvider recognise the route and give the perspective
  //    its own rail. BOTH are needed — `access` without `path` yields a tile that
  //    looks clickable and does nothing (WaffleOverlay bails on the click), and
  //    `path` without `access` makes it reachable by URL but unadvertised.
  //  - Its rail gates on the MARKETING OPS backend's own Asgardeo groups, not on
  //    people-app privileges — see useMarketingOpsGate and the wiring in
  //    SideRail. The `requires` on these sections is a coarse hint only.
  {
    key: "marketing",
    label: "Marketing Ops",
    // Gated on the Marketing Ops backend's own Asgardeo groups, not on
    // people-app privileges — see useMarketingOpsGate.
    externallyGated: true,
    icon: MegaphoneIcon,
    access: true,
    path: "/marketing-ops",
    forwardsToFirstItem: true,
    sections: MARKETING_OPS_SECTIONS,
  },
  // Security and Compliance — the GRC platform's Risk Hub, Audit Hub and Admin
  // Console, lifted from grc-tools rather than rewritten. Its own perspective:
  // a different function, and an authorization model no other perspective
  // shares.
  //
  // `externallyGated` for the same reason as Legal and Marketing Ops: `access`
  // only says the perspective is built, not that whoever opens it can use it.
  // Here the gate is the GRC backend's own privilege set — someone holding no
  // grant sees the perspective and is told plainly that they have none, which
  // is the right answer for a surface people are told exists.
  {
    // The key and path stay "security" while the LABEL is "Security and
    // Compliance". They are not the same thing: the key threads through the
    // route prefix, every item id, the privilege map, the hue and the app mark,
    // and renaming it would churn all of that plus the 16 navigation paths
    // inside the lifted tree, for no change a user could see.
    key: "security",
    label: "Security and Compliance",
    // The plain shield, not ShieldCheck — that one is Audit Hub's, transcribed
    // from the GRC source's nav.ts, and the two rendered identically one rail
    // row apart. Plain is the right glyph for the container anyway: Risk Hub
    // adds an exclamation, Audit Hub a tick, and this holds both. It also
    // matches the banded-shield launcher mark.
    icon: ShieldIcon,
    externallyGated: true,
    access: true,
    path: "/security",
    forwardsToFirstItem: true,
    // The "User Guide" row is NOT here: it covers Risk Hub AND Audit Hub, so
    // it belongs to neither one's group, and it's fetched from the GRC
    // backend (GET_USER_GUIDE_URL) rather than carried as registry data — see
    // useUserGuideUrl and SideRail's own pinned-to-bottom category.
    sections: [...appsToSections(SECURITY_APPS), ...otherAppsSections("security")],
  },
  // "Me" is the Home landing: the person's own profile plus everyday apps —
  // Leave, Menu, and the finance claims.
  //
  // It is also a default favourite. It appears in the launcher either way —
  // removing the favourite must not leave a user with no route back to it.
  {
    key: "me",
    label: "Me",
    icon: HouseIcon,
    access: true,
    path: "/me",
    sections: ME_SECTIONS,
  },
];

/**
 * Perspectives a user can actually be sent to: built (`access`) and routable
 * (`path`). Both are required — a locked perspective with a path is reachable by
 * URL but deliberately unadvertised.
 *
 * Shared because three surfaces need the same notion: the rail's cross-links,
 * the landing-page setting, and launcher favourites.
 */
export function reachablePerspectives(): PerspectiveDef[] {
  return PERSPECTIVES.filter((p) => p.access && typeof p.path === "string" && p.path.length > 0);
}

/**
 * Every perspective, for the launcher's "Apps" group.
 *
 * There used to be a `group` field splitting these from a "cross" set rendered
 * under "For you" in both the rail and the launcher. Both of those surfaces are
 * gone (the rail does not duplicate the launcher, and Me is a default
 * favourite), so the field ended up on every entry with nothing reading the
 * distinction. An alias rather than a second exported array, so there is one
 * list to keep in order.
 */
export const FUNCTIONAL_PERSPECTIVES = PERSPECTIVES;

export function findPerspectiveByPath(pathname: string): PerspectiveDef | undefined {
  const own = PERSPECTIVES.find((p) => p.path && pathname.startsWith(p.path));
  if (own) return own;
  // An app loaded inside One WSO2 (CSM at /csm) belongs to the perspective that
  // lists it, so its pages keep that perspective's rail.
  const key = perspectiveOfLoadedApp(pathname);
  return key ? findPerspectiveByKey(key) : undefined;
}

export function findPerspectiveByKey(key: string): PerspectiveDef | undefined {
  return PERSPECTIVES.find((p) => p.key === key);
}

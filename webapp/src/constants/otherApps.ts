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

import { otherAppGroups, otherAppPaths, otherAppUrls } from "@config/apiConfig";
import { isAtOrUnderPath } from "@config/microfrontends";
import {
  BookUserIcon,
  ChartLineIcon,
  ClipboardListIcon,
  CloudIcon,
  CodeIcon,
  CompassIcon,
  DraftingCompassIcon,
  FileTextIcon,
  GaugeIcon,
  GitBranchIcon,
  GlobeIcon,
  HammerIcon,
  KeyRoundIcon,
  LifeBuoyIcon,
  LandmarkIcon,
  PackageIcon,
  PackagePlusIcon,
  PlugIcon,
  PrinterIcon,
  QrCodeIcon,
  ReceiptTextIcon,
  ServerCogIcon,
  StoreIcon,
  WifiIcon,
  UserSearchIcon,
  UsersIcon,
  WrenchIcon,
  type LucideIcon,
} from "@wso2/oxygen-ui-icons-react";
import type { PerspectiveSection } from "@constants/perspectives";

/**
 * The perspectives that link to other apps. Customer Success holds nothing but
 * these links. "infra" is the Digital Operations perspective (its key predates
 * the name).
 */
export type OtherAppPerspective =
  | "people"
  | "finance"
  | "sales"
  | "engineering"
  | "security"
  | "infra"
  | "customer-success";

/** A rail group that holds related linked apps within a perspective. */
export type OtherAppGroupId = "source-code" | "builds-artifacts" | "product-sites" | "network-vpn" | "requests";

/** The rail groups, in the order they appear in a perspective's rail. */
export const OTHER_APP_GROUPS: readonly { id: OtherAppGroupId; label: string; icon: LucideIcon }[] = [
  { id: "source-code", label: "Source Code", icon: GitBranchIcon },
  { id: "builds-artifacts", label: "Builds & Artifacts", icon: HammerIcon },
  { id: "product-sites", label: "Product Sites", icon: GlobeIcon },
  { id: "network-vpn", label: "Network & VPN", icon: WifiIcon },
  { id: "requests", label: "Requests", icon: ClipboardListIcon },
];

/** A WSO2 tool One WSO2 links to but does not host. */
export interface OtherApp {
  /** Key of the app's address in `ONE_WSO2_OTHER_APP_URLS`. */
  id: string;
  label: string;
  /** The app's name in the App Marketplace, which people still search by. */
  marketplaceName: string;
  /** What the app is for, shown on its Ask Novera search result. */
  hint: string;
  /** More words Ask Novera search matches, lower case. */
  keywords: readonly string[];
  perspective: OtherAppPerspective;
  icon: LucideIcon;
  /** Reachable only on the WSO2 VPN; the rail and the search result say so. */
  vpnOnly?: boolean;
  /**
   * The rail group of related apps it sits in. Without one, it is an item of
   * its own in the perspective's rail.
   */
  group?: OtherAppGroupId;
  /**
   * Linked from a group the rail already has for this app (see `otherAppRow`),
   * so `otherAppsSections` leaves it out.
   */
  inOwnGroup?: boolean;
  /**
   * Ask Novera search already has its own entry for this app (the CSM portal's
   * "Customer Success Management (CSM)"), so `otherAppDirectoryEntries` adds none.
   */
  ownSearchEntry?: boolean;
}

/** Text appended to the label of an app reachable only on the VPN. */
export const VPN_ONLY_SUFFIX = " (VPN)";

/** The Ask Novera search category of each perspective's other apps. */
export const OTHER_APP_CATEGORY: Readonly<Record<OtherAppPerspective, string>> = {
  people: "People Ops",
  finance: "Finance",
  sales: "Sales",
  engineering: "Engineering",
  security: "Security",
  infra: "Digital Operations",
  "customer-success": "Customer Success",
};

/** Every linked app, in rail order within each perspective. */
export const OTHER_APPS: readonly OtherApp[] = [
  {
    id: "people-app",
    label: "People App",
    marketplaceName: "People App",
    hint: "Onboarding, the employee directory and the Master Data screens not yet in One WSO2",
    keywords: ["onboarding", "employee directory", "hris", "people admin"],
    perspective: "people",
    icon: UsersIcon,
  },

  {
    id: "netsuite",
    label: "NetSuite",
    marketplaceName: "NetSuite",
    hint: "The finance system",
    keywords: ["netsuite", "erp"],
    perspective: "finance",
    icon: LandmarkIcon,
  },
  {
    id: "msl-payslip",
    label: "MSL Payslip Viewer",
    marketplaceName: "MSL Payslip Viewer",
    hint: "Your payslips, from the payroll provider",
    keywords: ["payslip", "salary slip", "pay slip", "payroll"],
    perspective: "finance",
    icon: ReceiptTextIcon,
  },

  {
    id: "salesforce",
    label: "Salesforce",
    marketplaceName: "Salesforce",
    hint: "Accounts, opportunities and contacts",
    keywords: ["salesforce", "sfdc", "crm"],
    perspective: "sales",
    icon: CloudIcon,
  },
  {
    id: "sales-pitstop",
    label: "Sales Pitstop App",
    marketplaceName: "Sales Pitstop",
    hint: "The Sales Pitstop hub",
    keywords: ["pitstop", "sales pitstop", "sales hub"],
    perspective: "sales",
    icon: StoreIcon,
    inOwnGroup: true,
  },
  {
    id: "sales-insights-dashboard",
    label: "Sales Insights Dashboard",
    marketplaceName: "Sales Insights Dashboard",
    hint: "A Looker Studio report of sales insights",
    keywords: ["sales insights", "looker", "sales dashboard"],
    perspective: "sales",
    icon: ChartLineIcon,
  },

  {
    // Its address is ONE_WSO2_CSM_URL (see otherAppUrls), not an entry of
    // ONE_WSO2_OTHER_APP_URLS. It used to be a launcher tile of its own. With
    // ONE_WSO2_CSM_REMOTE_ENTRY_URL set it is loaded inside One WSO2 at /csm
    // (see otherAppPaths), and is then listed whether or not it has an address.
    id: "csm",
    label: "CSM Portal",
    marketplaceName: "CSM",
    hint: "The Customer Success Management portal",
    keywords: ["csm", "csm portal", "customer success management"],
    perspective: "customer-success",
    icon: LifeBuoyIcon,
    ownSearchEntry: true,
  },
  {
    id: "explorecs",
    label: "ExploreCS",
    marketplaceName: "ExploreCS - Internal CS Site",
    hint: "The internal Customer Success site",
    keywords: ["explorecs", "explore cs", "cs site"],
    perspective: "customer-success",
    icon: CompassIcon,
  },
  {
    id: "cs-tools",
    label: "CS Tools",
    marketplaceName: "CS Tools",
    hint: "The Customer Success tools site",
    keywords: ["cs tools", "customer success tools"],
    perspective: "customer-success",
    icon: WrenchIcon,
  },
  {
    id: "cs-tooling-site",
    label: "CS Tooling Development Site",
    marketplaceName: "CS Tooling Development Site",
    hint: "The CS tooling team's site",
    keywords: ["cs tooling", "tooling site"],
    perspective: "customer-success",
    icon: CodeIcon,
  },
  {
    id: "sa-site",
    label: "Solutions Architecture Site",
    marketplaceName: "Solutions Architecture Site",
    hint: "The Solutions Architecture team's site",
    keywords: ["solutions architecture", "sa site", "solution architects"],
    perspective: "engineering",
    group: "product-sites",
    icon: DraftingCompassIcon,
  },

  {
    id: "wso2-github",
    label: "WSO2 GitHub",
    marketplaceName: "WSO2 GitHub",
    hint: "The WSO2 GitHub organisation",
    keywords: ["github", "wso2 github", "repositories"],
    perspective: "engineering",
    group: "source-code",
    icon: GitBranchIcon,
  },
  {
    id: "support-github",
    label: "Support GitHub",
    marketplaceName: "Support GitHub",
    hint: "The WSO2 Support GitHub organisation",
    keywords: ["support github", "support repositories"],
    perspective: "engineering",
    group: "source-code",
    icon: GitBranchIcon,
  },
  {
    id: "nexus",
    label: "WSO2 Nexus Repository",
    marketplaceName: "WSO2 Nexus Repository",
    hint: "WSO2's Maven artifact repository",
    keywords: ["nexus", "maven", "artifacts"],
    perspective: "engineering",
    group: "builds-artifacts",
    icon: PackageIcon,
  },
  {
    id: "public-jenkins",
    label: "Public Jenkins",
    marketplaceName: "Public Jenkins",
    hint: "The public build server",
    keywords: ["jenkins", "public jenkins", "builds"],
    perspective: "engineering",
    group: "builds-artifacts",
    icon: HammerIcon,
    vpnOnly: true,
  },
  {
    id: "support-jenkins",
    label: "Support Jenkins",
    marketplaceName: "Support Jenkins",
    hint: "The Support build server",
    keywords: ["jenkins", "support jenkins"],
    perspective: "engineering",
    group: "builds-artifacts",
    icon: HammerIcon,
    vpnOnly: true,
  },
  {
    id: "connector-store-docs",
    label: "Connector Store Documentation",
    marketplaceName: "Connector Store Documentation",
    hint: "Documentation for the Connector Store",
    keywords: ["connector store", "connectors"],
    perspective: "engineering",
    group: "product-sites",
    icon: PlugIcon,
  },
  {
    id: "apim-site",
    label: "APIM Site",
    marketplaceName: "APIM Site",
    hint: "The API Manager team's site",
    keywords: ["apim", "api manager"],
    perspective: "engineering",
    group: "product-sites",
    icon: GlobeIcon,
  },

  {
    id: "vpn-setup-guide",
    label: "VPN Setup Guide",
    marketplaceName: "VPN Setup Guide",
    hint: "How to set up the WSO2 VPN",
    keywords: ["vpn", "vpn setup"],
    perspective: "infra",
    group: "network-vpn",
    icon: KeyRoundIcon,
  },
  {
    id: "vpn-qr-code",
    label: "My VPN QR Code",
    marketplaceName: "My VPN QR Code",
    hint: "Your VPN QR code, for setting up the VPN on a device",
    keywords: ["vpn qr", "vpn code", "qr code"],
    perspective: "infra",
    group: "network-vpn",
    icon: QrCodeIcon,
  },
  {
    id: "guest-wifi",
    label: "Guest WiFi",
    marketplaceName: "Guest WiFi",
    hint: "The Guest WiFi app",
    keywords: ["wifi", "guest wifi", "wi-fi"],
    perspective: "infra",
    group: "network-vpn",
    icon: WifiIcon,
    vpnOnly: true,
  },
  {
    id: "network-printer-guide",
    label: "Network Printer Setup Guide",
    marketplaceName: "Network Printer Setup Guide",
    hint: "How to set up the office printers",
    keywords: ["printer", "printing"],
    perspective: "infra",
    group: "network-vpn",
    icon: PrinterIcon,
  },
  {
    id: "diy-infra-portal",
    label: "DIY Infra Portal",
    marketplaceName: "DIY Infra Portal",
    hint: "The DIY Infra Portal",
    keywords: ["diy infra", "self-service infra"],
    perspective: "infra",
    group: "requests",
    icon: ServerCogIcon,
    vpnOnly: true,
  },
  {
    id: "new-software-request",
    label: "Request Approval for New Software",
    marketplaceName: "Request Approval for New Software",
    hint: "Ask for approval to use new software",
    keywords: ["software approval", "new software", "software request"],
    perspective: "infra",
    group: "requests",
    icon: PackagePlusIcon,
  },

  {
    // Named for its host, not "Security & Compliance Portal" as in the
    // marketplace: this perspective already is the Security and Compliance
    // area, and that name on a link to a different site would mean two things.
    id: "security-compliance-site",
    label: "Security & Compliance Google Site",
    marketplaceName: "Security & Compliance Portal",
    hint: "The Security and Compliance team's Google Site",
    keywords: ["security site", "compliance site", "security policies"],
    perspective: "security",
    icon: FileTextIcon,
  },
  {
    id: "security-self-service-dashboard",
    label: "Security Self-Service Dashboard",
    marketplaceName: "Security Self-Service Dashboard",
    hint: "A Looker Studio report for security self-service",
    keywords: ["security dashboard", "self-service dashboard", "looker"],
    perspective: "security",
    icon: GaugeIcon,
  },

  {
    id: "hr-site",
    label: "HR Site",
    marketplaceName: "HR Site",
    hint: "The HR team's site",
    keywords: ["hr", "human resources", "hr policies"],
    perspective: "people",
    icon: BookUserIcon,
  },
  {
    id: "ats",
    label: "Applicant Tracking System",
    marketplaceName: "Applicant Tracking System (ATS)",
    hint: "Hiring: job openings, candidates and interviews",
    keywords: ["ats", "applicant tracking", "recruitment", "hiring", "candidates"],
    perspective: "people",
    icon: UserSearchIcon,
  },
];

/**
 * A perspective's linked apps, for the end of its rail. Apps that share a group
 * (`OTHER_APP_GROUPS`, in that order) sit inside it, each opening in a new tab;
 * every other app is an item of its own, a link that leaves One WSO2. Only apps
 * with an address are listed, so a group or item with none is left out. An app
 * loaded inside One WSO2 (`paths`) is a row that routes to it instead.
 *
 * @param perspective - The perspective whose apps to list.
 * @param urls - App id → address; defaults to `ONE_WSO2_OTHER_APP_URLS`.
 * @param paths - App id → in-app path, for apps loaded inside One WSO2.
 * @returns The groups, then the items of their own.
 */
export function otherAppsSections(
  perspective: OtherAppPerspective,
  urls: Readonly<Record<string, string>> = otherAppUrls,
  paths: Readonly<Record<string, string>> = otherAppPaths,
): PerspectiveSection[] {
  const apps = OTHER_APPS.filter((app) => app.perspective === perspective && !app.inOwnGroup);
  const groups = OTHER_APP_GROUPS.flatMap((group): PerspectiveSection[] => {
    const rows = apps.filter((app) => app.group === group.id).flatMap((app) => rowFor(app, urls, paths));
    if (rows.length === 0) return [];
    return [{ id: `${perspective}-${group.id}`, label: group.label, icon: group.icon, alwaysGroup: true, children: rows }];
  });
  const items = apps.filter((app) => !app.group).flatMap((app) => itemFor(app, urls, paths));
  return [...groups, ...items];
}

/**
 * The perspective that lists an app loaded inside One WSO2, for a path at or
 * under where that app is mounted (CSM at /csm).
 *
 * @param pathname - The current path.
 * @param paths - App id → in-app path; defaults to `otherAppPaths`.
 * @returns The perspective's key, or undefined when no loaded app owns the path.
 */
export function perspectiveOfLoadedApp(
  pathname: string,
  paths: Readonly<Record<string, string>> = otherAppPaths,
): OtherAppPerspective | undefined {
  for (const [id, path] of Object.entries(paths)) {
    if (!isAtOrUnderPath(pathname, path)) continue;
    return OTHER_APPS.find((app) => app.id === id)?.perspective;
  }
  return undefined;
}

/**
 * The rail row for one linked app, for a group the rail already has for it.
 *
 * @param id - The app's id in `OTHER_APPS`.
 * @param urls - App id → address; defaults to `ONE_WSO2_OTHER_APP_URLS`.
 * @returns The row as the only element, or no elements when the app has no address.
 */
export function otherAppRow(
  id: string,
  urls: Readonly<Record<string, string>> = otherAppUrls,
): PerspectiveSection[] {
  const app = OTHER_APPS.find((candidate) => candidate.id === id);
  return app ? rowFor(app, urls) : [];
}

/**
 * An app's own rail item: a route to it when it is loaded inside One WSO2,
 * otherwise a link to its address, or none when it has neither.
 */
function itemFor(
  app: OtherApp,
  urls: Readonly<Record<string, string>>,
  paths: Readonly<Record<string, string>> = {},
): PerspectiveSection[] {
  const path = paths[app.id];
  if (path) return [{ id: otherAppItemId(app.id), label: railLabel(app), icon: app.icon, path }];
  const url = urls[app.id] ?? "";
  if (!url) return [];
  return [{ id: otherAppItemId(app.id), label: railLabel(app), icon: app.icon, externalUrl: url }];
}

/** The label an app shows in the rail: its name, and " (VPN)" when only the VPN reaches it. */
function railLabel(app: OtherApp): string {
  return app.vpnOnly ? `${app.label}${VPN_ONLY_SUFFIX}` : app.label;
}

/**
 * The row in a group for `app`: a route to it when it is loaded inside One
 * WSO2, otherwise one that opens it in a new tab, or none when it has neither.
 */
function rowFor(
  app: OtherApp,
  urls: Readonly<Record<string, string>>,
  paths: Readonly<Record<string, string>> = {},
): PerspectiveSection[] {
  const path = paths[app.id];
  if (path) return [{ id: otherAppItemId(app.id), label: railLabel(app), icon: app.icon, path }];
  const url = urls[app.id] ?? "";
  if (!url) return [];
  return [
    {
      id: otherAppItemId(app.id),
      label: railLabel(app),
      icon: app.icon,
      onSelect: () => {
        window.open(url, "_blank", "noopener,noreferrer");
      },
      opensInNewTab: true,
      outboundUrl: url,
    },
  ];
}

/** The start of every linked app's rail row and Ask Novera entry id. */
const OTHER_APP_ITEM_PREFIX = "other-app-";

/**
 * The id of a linked app's rail row and Ask Novera entry.
 *
 * @param appId - The app's id in `OTHER_APPS`.
 * @returns `other-app-<app id>`.
 */
export function otherAppItemId(appId: string): string {
  return `${OTHER_APP_ITEM_PREFIX}${appId}`;
}

/**
 * The rail and Ask Novera ids of the apps that `ONE_WSO2_OTHER_APP_GROUPS`
 * restricts to some groups. Every other linked app is shown to everyone.
 *
 * @param groups - App id → the groups that may see it; defaults to `ONE_WSO2_OTHER_APP_GROUPS`.
 * @returns The ids, `other-app-<app id>`.
 */
export function restrictedOtherAppItemIds(
  groups: Readonly<Record<string, readonly string[]>> = otherAppGroups,
): ReadonlySet<string> {
  return new Set(Object.keys(groups).map(otherAppItemId));
}

/** The linked apps restricted to some groups in this deployment, by rail and Ask Novera id. */
export const OTHER_APP_RESTRICTED_ITEM_IDS: ReadonlySet<string> = restrictedOtherAppItemIds();

/**
 * The perspectives whose rail links at least one restricted app. Each linked
 * app's row is only ever in its own perspective, so these are the only ones
 * the groups check has anything to answer on.
 *
 * @param groups - App id → the groups that may see it; defaults to `ONE_WSO2_OTHER_APP_GROUPS`.
 * @returns The perspective keys.
 */
export function restrictedOtherAppPerspectives(
  groups: Readonly<Record<string, readonly string[]>> = otherAppGroups,
): ReadonlySet<string> {
  const restricted = new Set(Object.keys(groups));
  return new Set(OTHER_APPS.filter((app) => restricted.has(app.id)).map((app) => app.perspective));
}

/** The perspectives that link a restricted app in this deployment. */
export const OTHER_APP_RESTRICTED_PERSPECTIVES: ReadonlySet<string> = restrictedOtherAppPerspectives();

/**
 * The ids in `groups` that name no app in `OTHER_APPS`. Such an entry
 * restricts nothing, so the app it meant stays open to everyone.
 *
 * @param groups - App id → the groups that may see it; defaults to `ONE_WSO2_OTHER_APP_GROUPS`.
 * @returns The unknown ids, in config order.
 */
export function unknownOtherAppGroupIds(
  groups: Readonly<Record<string, readonly string[]>> = otherAppGroups,
): string[] {
  const known = new Set(OTHER_APPS.map((app) => app.id));
  return Object.keys(groups).filter((id) => !known.has(id));
}

// A misspelt id ("ATS" for "ats") would leave that app open to everyone with
// no other sign, so say so once when the config is read.
const unknownGroupIds = unknownOtherAppGroupIds();
if (unknownGroupIds.length > 0) {
  console.warn(
    `[other-apps] ONE_WSO2_OTHER_APP_GROUPS names no linked app with the id ${unknownGroupIds.map((id) => `"${id}"`).join(", ")}. ` +
      `Those entries restrict nothing. Ids are case-sensitive and match the ones in ONE_WSO2_OTHER_APP_URLS.`,
  );
}

/**
 * Whether someone in `userGroups` may see the linked app with this rail or Ask
 * Novera id: always for an app with no groups set, otherwise only when they are
 * in one of its groups. Group names must match exactly. Presentation only: the
 * app itself still decides who may use it.
 *
 * @param itemId - The row or entry id, `other-app-<app id>`.
 * @param userGroups - The signed-in person's groups (the id_token's `groups` claim).
 * @param groups - App id → the groups that may see it; defaults to `ONE_WSO2_OTHER_APP_GROUPS`.
 * @returns True when the app may be shown.
 */
export function otherAppItemAllowed(
  itemId: string,
  userGroups: readonly string[],
  groups: Readonly<Record<string, readonly string[]>> = otherAppGroups,
): boolean {
  if (!itemId.startsWith(OTHER_APP_ITEM_PREFIX)) return true;
  const allowed = groups[itemId.slice(OTHER_APP_ITEM_PREFIX.length)];
  if (!allowed) return true;
  return allowed.some((group) => userGroups.includes(group));
}

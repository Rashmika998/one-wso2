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

import { afterEach, describe, expect, it, vi } from "vitest";
import type { Capability } from "@constants/appMenu";
import { OTHER_APPS } from "@constants/otherApps";
import {
  DIRECTORY_CATALOG,
  isDirectoryEntryPermitted,
  otherAppDirectoryEntries,
  searchDirectories,
} from "./directoryCatalog";

/** Every capability some catalog entry asks for, so a search sees every entry. */
const ALL_CAPS = new Set<Capability>([
  "employee",
  ...DIRECTORY_CATALOG.flatMap((entry) => entry.requires ?? []),
]);

const originalConfig = window.config;

afterEach(() => {
  window.config = originalConfig;
  vi.resetModules();
});

describe("otherAppDirectoryEntries", () => {
  it("has no entry for a tool with no address", () => {
    expect(otherAppDirectoryEntries({})).toEqual([]);
  });

  it("opens each configured tool in a new tab, under its perspective's category", () => {
    const [netsuite] = otherAppDirectoryEntries({ netsuite: "https://netsuite.example" });
    expect(netsuite).toMatchObject({
      id: "other-app-netsuite",
      title: "NetSuite",
      label: "Open NetSuite",
      href: "https://netsuite.example",
      category: "Finance",
      isExternal: true,
      hasWebApp: true,
      hint: "The finance system. Opens in a new tab.",
    });
    expect(netsuite.keywords).toEqual(expect.arrayContaining(["netsuite", "erp"]));
  });

  it("says a VPN-only tool needs the VPN", () => {
    const [jenkins] = otherAppDirectoryEntries({ "public-jenkins": "https://jenkins.example" });
    expect(jenkins.title).toBe("Public Jenkins (VPN)");
    expect(jenkins.hint).toBe("The public build server. Opens in a new tab; needs the VPN.");
  });

  it("titles a tool linked from its own rail group by its marketplace name", () => {
    const [pitstop] = otherAppDirectoryEntries({ "sales-pitstop": "https://pitstop.example" });
    expect(pitstop.title).toBe("Sales Pitstop");
    expect(pitstop.label).toBe("Open Sales Pitstop");
  });

  it("keeps registry order and builds one entry per configured tool", () => {
    const urls = Object.fromEntries(OTHER_APPS.map((app) => [app.id, `https://${app.id}.example`]));
    expect(otherAppDirectoryEntries(urls).map((entry) => entry.id)).toEqual(
      OTHER_APPS.filter((app) => !app.ownSearchEntry).map((app) => `other-app-${app.id}`),
    );
  });

  it("opens an app loaded inside One WSO2 on its own page, not in a new tab", () => {
    const [netsuite] = otherAppDirectoryEntries({ netsuite: "https://netsuite.example" }, { netsuite: "/netsuite" });
    expect(netsuite).toMatchObject({ id: "other-app-netsuite", href: "/netsuite", isExternal: false });
    expect(netsuite.hint).toBe("The finance system.");
  });

  it("lists an app loaded inside One WSO2 even with no outside address", () => {
    expect(otherAppDirectoryEntries({}, { netsuite: "/netsuite" }).map((entry) => entry.id)).toEqual(["other-app-netsuite"]);
  });

  // The CSM portal already has "Customer Success Management (CSM)" in search.
  it("adds no second search entry for the CSM portal", () => {
    expect(otherAppDirectoryEntries({ csm: "https://csm.example" })).toEqual([]);
  });
});

describe("searchDirectories", () => {
  it("finds a configured marketplace tool by its marketplace name", async () => {
    window.config = {
      ...(originalConfig ?? {}),
      ONE_WSO2_OTHER_APP_URLS: {
        "msl-payslip": "https://payslip.example",
        "security-compliance-site": "https://security-site.example",
      },
    } as Window["config"];
    vi.resetModules();
    const fresh = await import("./directoryCatalog");
    expect(fresh.searchDirectories("MSL Payslip Viewer", ALL_CAPS)[0]?.id).toBe("other-app-msl-payslip");
    // Labelled differently in One WSO2, still found by its marketplace name.
    expect(fresh.searchDirectories("Security & Compliance Portal", ALL_CAPS)[0]?.id).toBe("other-app-security-compliance-site");
  });

  it("does not offer a tool whose address is not configured", async () => {
    window.config = { ...(originalConfig ?? {}), ONE_WSO2_OTHER_APP_URLS: {} } as Window["config"];
    vi.resetModules();
    const fresh = await import("./directoryCatalog");
    expect(fresh.searchDirectories("payslip", ALL_CAPS).map((entry) => entry.id)).not.toContain(
      "other-app-msl-payslip",
    );
  });

  it.each([
    ["Leave App", "me-leave"],
    ["Dinner On Demand", "me-menu"],
    ["Menu and Meals App", "me-menu"],
    ["Email Group Manager", "po-email-groups"],
    ["Banking App", "po-banking"],
    ["Org Chart App", "po-org-chart"],
    ["Performance Appraisal App", "po-par"],
    ["Promotion App", "po-promotions"],
    ["Expense Claims App", "fin-expenses"],
    ["Credit Card Expenses", "fin-cc"],
    ["Product Download Stats - GitHub", "eng-downloads"],
    ["GITHUB - Repo Creation Request", "infra-requests"],
    ["repo creation request", "infra-requests"],
    ["Infra Portal", "infra-portal"],
  ])("finds the One WSO2 screen for the marketplace app %s", (name, id) => {
    expect(searchDirectories(name, ALL_CAPS)[0]?.id).toBe(id);
  });
});

// Rewards' six screens, held back until its flag is on, as the Swag Store's are.
describe("Rewards' search entries", () => {
  const rewards = () => DIRECTORY_CATALOG.filter((entry) => entry.category === "Rewards");

  it("has one entry for each screen, behind the rewards flag", () => {
    expect(rewards().map((entry) => [entry.id, entry.href])).toEqual([
      ["rewards-activities", "/rewards/activities"],
      ["rewards-new-claim", "/rewards/claims/new"],
      ["rewards-claims", "/rewards/claims"],
      ["rewards-approvals", "/people-ops/rewards/approvals"],
      ["rewards-payments", "/people-ops/rewards/payments"],
      ["rewards-catalog", "/people-ops/rewards/catalog"],
    ]);
    for (const entry of rewards()) {
      expect(entry).toMatchObject({ previewFlag: "rewards", hasWebApp: true });
      expect(entry.isExternal).toBeFalsy();
      expect(entry.tags.length).toBeGreaterThan(0);
      expect(entry.keywords.length).toBeGreaterThan(0);
    }
  });

  it("is not offered while the flag is off", () => {
    window.config = { ...(originalConfig ?? {}), ONE_WSO2_PREVIEW_FEATURES: {} } as Window["config"];
    expect(rewards()).toHaveLength(6);
    expect(rewards().some((entry) => isDirectoryEntryPermitted(entry))).toBe(false);
    expect(searchDirectories("rewards", ALL_CAPS).map((entry) => entry.category)).not.toContain("Rewards");
  });

  it("is offered to every employee once the flag is on", () => {
    window.config = { ...(originalConfig ?? {}), ONE_WSO2_PREVIEW_FEATURES: { rewards: true } } as Window["config"];
    expect(rewards()).toHaveLength(6);
    expect(rewards().every((entry) => isDirectoryEntryPermitted(entry))).toBe(true);
  });

  it.each([
    ["what earns coins", "rewards-activities"],
    ["claim coins", "rewards-new-claim"],
    ["my claims", "rewards-claims"],
    ["rewards approvals", "rewards-approvals"],
    ["rewards payments", "rewards-payments"],
    ["failed payments", "rewards-payments"],
    ["retry payment", "rewards-payments"],
    ["treasury balance", "rewards-payments"],
    ["rewards catalog", "rewards-catalog"],
    ["manage activities", "rewards-catalog"],
    // An alias, not the title: it must still find Approvals when the wording around Approve is taken out.
    ["claims waiting for me", "rewards-approvals"],
    ["coin claims", "rewards-claims"],
  ])("finds %s", (query, id) => {
    window.config = { ...(originalConfig ?? {}), ONE_WSO2_PREVIEW_FEATURES: { rewards: true } } as Window["config"];
    expect(searchDirectories(query, ALL_CAPS)[0]?.id).toBe(id);
  });

  // Rewards Approvals sits beside Finance's Claim Approval, which owns "approve claims".
  it("leaves approve claims to Finance's Claim Approval", () => {
    window.config = { ...(originalConfig ?? {}), ONE_WSO2_PREVIEW_FEATURES: { rewards: true } } as Window["config"];
    expect(searchDirectories("approve claims", ALL_CAPS)[0]?.id).toBe("fin-claim-approval");
  });

  // Approve ships in frontend PR 3, which words these for it. Until then Approvals lets a reader review and reject.
  it("does not promise Approve in the Approvals entry yet", () => {
    const entry = rewards().find((e) => e.id === "rewards-approvals")!;
    expect(entry.hint).toBe("Review the Rewards claims waiting for you");
    expect(entry.keywords.filter((keyword) => /\bapprove\b/.test(keyword))).toEqual([]);
  });
});

// The CSM portal's own search entry follows how CSM is reached.
describe("the CSM portal's search entry", () => {
  async function csmEntry(config: Record<string, unknown>) {
    vi.resetModules();
    window.config = { ...(originalConfig ?? {}), ...config } as Window["config"];
    const fresh = await import("./directoryCatalog");
    const entry = fresh.DIRECTORY_CATALOG.find((candidate) => candidate.id === "csm-portal")!;
    return { entry, permitted: fresh.isDirectoryEntryPermitted(entry) };
  }

  it("opens the portal's own address in a new tab when only that is set", async () => {
    const { entry, permitted } = await csmEntry({ ONE_WSO2_CSM_URL: "https://csm.example" });
    expect(entry).toMatchObject({ href: "https://csm.example", isExternal: true });
    expect(permitted).toBe(true);
  });

  it("goes to /csm inside One WSO2 when the remote entry is set, with or without the address", async () => {
    for (const config of [
      { ONE_WSO2_CSM_REMOTE_ENTRY_URL: "https://csm.example/remoteEntry.js" },
      { ONE_WSO2_CSM_REMOTE_ENTRY_URL: "https://csm.example/remoteEntry.js", ONE_WSO2_CSM_URL: "https://csm.example" },
    ]) {
      const { entry, permitted } = await csmEntry(config);
      expect(entry).toMatchObject({ href: "/csm", isExternal: false });
      expect(permitted).toBe(true);
    }
  });

  it("is not offered when neither is set", async () => {
    const { permitted } = await csmEntry({ ONE_WSO2_CSM_URL: undefined, ONE_WSO2_CSM_REMOTE_ENTRY_URL: undefined });
    expect(permitted).toBe(false);
  });
});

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
import { describe, expect, it } from "vitest";
import { createPublisher, embeddedApp, menuFor, validMenuItems, validNavItems, validSearchResults } from "./embeddedApp";

describe("embeddedApp", () => {
  it("offers an app's search only once the app has answered one", () => {
    embeddedApp.setActiveApp("csm");
    expect(embeddedApp.getState().searchable).toBe(false);
    embeddedApp.setSearch(null);
    expect(embeddedApp.getState().searchable).toBe(true);
  });

  it("starts the next app without search", () => {
    embeddedApp.setActiveApp("csm");
    embeddedApp.setSearch(null);
    embeddedApp.setActiveApp(null);
    embeddedApp.setActiveApp("other");
    expect(embeddedApp.getState().searchable).toBe(false);
  });
});

describe("checking what an app hands over", () => {
  const item = { id: "dashboard", label: "Dashboards", path: "/dashboard" };

  it("keeps a menu whose every item is well formed", () => {
    expect(validNavItems([item])).toEqual([item]);
  });

  it("drops the whole menu for a null item or one missing a field", () => {
    expect(validNavItems([null])).toBeNull();
    expect(validNavItems([item, { id: "x", label: "No path" }])).toBeNull();
    expect(validNavItems("not a list")).toBeNull();
  });

  it("refuses a path that does not start with a slash, which would build a broken link", () => {
    expect(validNavItems([{ ...item, path: "dashboard" }])).toBeNull();
    const result = { key: "c1", kind: "case", label: "CS1", path: "cases/1" };
    expect(validSearchResults({ query: "cs", loading: false, results: [result] })?.results).toEqual([]);
  });

  it("never stores a malformed menu, live or listed early", () => {
    embeddedApp.setActiveApp("csm");
    embeddedApp.setNav([null] as never);
    expect(embeddedApp.getState().nav).toBeNull();
    embeddedApp.setDefaultNav("csm", [null]);
    expect(embeddedApp.getState().defaultNavs.csm).toBeUndefined();
    embeddedApp.setDefaultNav("csm", [item]);
    expect(embeddedApp.getState().defaultNavs.csm).toEqual([item]);
  });

  it("leaves out search results it cannot show, keeping the rest", () => {
    const good = { key: "c1", kind: "case", label: "CS1", path: "/cases/1" };
    const checked = validSearchResults({
      query: "cs",
      loading: false,
      results: [good, null, { key: "x", kind: "unknown-kind", label: "X", path: "/x" }],
    });
    expect(checked).toEqual({ query: "cs", loading: false, results: [good] });
    expect(validSearchResults({ results: [] })).toBeNull();
  });

  it("keeps only account-menu entries with a label and an action", () => {
    const onSelect = () => {};
    expect(validMenuItems([{ id: "p", label: "Profile", onSelect }, { id: "q", label: "No action" }])).toEqual([
      { id: "p", label: "Profile", onSelect },
    ]);
    expect(validMenuItems([{ id: "q", label: "No action" }])).toBeNull();
  });
});

describe("what the open app handed over", () => {
  const item = { id: "dashboard", label: "Dashboards", path: "/dashboard" };

  it("keeps the single row, not the early menu, when the live menu is malformed", () => {
    embeddedApp.setActiveApp(null);
    embeddedApp.setDefaultNav("csm", [item]);
    embeddedApp.setActiveApp("csm");
    expect(menuFor(embeddedApp.getState(), "csm")).toEqual([item]);
    embeddedApp.setNav([null] as never);
    expect(menuFor(embeddedApp.getState(), "csm")).toBeNull();
    // A menu that has not arrived (null) is not a rejection: the early one shows.
    embeddedApp.setNav(null);
    expect(menuFor(embeddedApp.getState(), "csm")).toEqual([item]);
  });

  it("rejects an icon React cannot draw", () => {
    expect(validNavItems([{ ...item, icon: {} }])).toBeNull();
    expect(validNavItems([{ ...item, icon: () => null }])).not.toBeNull();
    // A memo or forwardRef must have something inside to draw.
    expect(validNavItems([{ ...item, icon: { $$typeof: Symbol.for("react.memo") } }])).toBeNull();
    expect(validNavItems([{ ...item, icon: { $$typeof: Symbol.for("react.forward_ref") } }])).toBeNull();
    expect(validNavItems([{ ...item, icon: { $$typeof: Symbol.for("react.memo"), type: () => null } }])).not.toBeNull();
    const forwardRef = { $$typeof: Symbol.for("react.forward_ref"), render: () => null };
    expect(validNavItems([{ ...item, icon: forwardRef }])).not.toBeNull();
    expect(validNavItems([{ ...item, icon: { $$typeof: Symbol.for("react.memo"), type: forwardRef } }])).not.toBeNull();
  });

  it("clears everything the app handed over when the open app changes", () => {
    embeddedApp.setActiveApp("csm");
    embeddedApp.setNav([item]);
    embeddedApp.setSearch({ query: "q", loading: false, results: [] });
    embeddedApp.setPageTitle("Dashboards");
    embeddedApp.setAccountMenu([{ id: "p", label: "Profile", onSelect: () => {} }]);
    embeddedApp.setActiveApp(null);
    const s = embeddedApp.getState();
    expect([s.nav, s.search, s.pageTitle, s.accountMenu, s.searchable]).toEqual([null, null, null, null, false]);
  });

  it("takes back what a failed app handed over, keeping its page open", () => {
    embeddedApp.setActiveApp("csm");
    embeddedApp.setNav([item]);
    embeddedApp.setSearch({ query: "q", loading: true, results: [] });
    embeddedApp.setPageTitle("Dashboards");
    embeddedApp.setAccountMenu([{ id: "p", label: "Profile", onSelect: () => {} }]);
    embeddedApp.clearHandedOver();
    const s = embeddedApp.getState();
    expect([s.nav, s.search, s.pageTitle, s.pageTitleAddress, s.accountMenu, s.searchable]).toEqual([
      null,
      null,
      null,
      null,
      null,
      false,
    ]);
    expect(s.activeAppId).toBe("csm");
  });
});

describe("opening and closing an app's page", () => {
  const item = { id: "dashboard", label: "Dashboards", path: "/dashboard" };

  it("keeps what a revisited app registered before its page marked it open", () => {
    embeddedApp.setActiveApp(null);
    // A cached app's own effects run before the page's: it registers first.
    embeddedApp.setNav([item]);
    embeddedApp.setActiveApp("csm");
    expect(embeddedApp.getState().nav).toEqual([item]);
  });

  it("ignores reports from a mount whose page has closed", () => {
    embeddedApp.setActiveApp(null);
    const earlier = createPublisher();
    embeddedApp.setActiveApp("csm");
    earlier.retire();
    embeddedApp.setActiveApp(null);
    const current = createPublisher();
    embeddedApp.setActiveApp("csm");
    current.setPageTitle("Support");
    // The earlier mount's search finishing late does not land.
    earlier.setPageTitle("Dashboards");
    earlier.setAccountMenu([{ id: "p", label: "Profile", onSelect: () => {} }]);
    expect(embeddedApp.getState().pageTitle).toBe("Support");
    expect(embeddedApp.getState().accountMenu).toBeNull();
  });

  it("lets a publisher report again after it is revived (development's double mount)", () => {
    embeddedApp.setActiveApp("csm");
    const publisher = createPublisher();
    publisher.retire();
    publisher.revive();
    publisher.setPageTitle("Cases");
    expect(embeddedApp.getState().pageTitle).toBe("Cases");
  });
});

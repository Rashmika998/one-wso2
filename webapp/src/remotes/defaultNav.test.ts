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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EmbeddedAppConfig } from "@config/microfrontends";

// The menu a deployment lists before its app is opened. It is fetched once,
// and a failure must leave the app's single rail row rather than break anything.

const loadRemoteModule = vi.fn();
vi.mock("./remoteComponent", () => ({ loadRemoteModule }));

const app: EmbeddedAppConfig = {
  id: "demo",
  label: "Demo App",
  shortLabel: "DEMO",
  basePath: "/demo",
  perspective: "customer-success",
  remoteEntryUrl: "https://demo.example.com/remoteEntry.js",
  exchangeScopes: ["openid"],
  fallbackUrl: "",
};

const sections = [
  { id: "dashboard", label: "Dashboard", path: "/dashboard" },
  { id: "cases", label: "Cases", path: "/cases" },
];

/** Waits for the promise chain `ensureDefaultNav` starts but does not return. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

/** A fresh copy of the modules, since the set of apps already asked about is module state. */
async function load() {
  vi.resetModules();
  const { ensureDefaultNav } = await import("./defaultNav");
  const { embeddedApp } = await import("./embeddedApp");
  return { ensureDefaultNav, embeddedApp };
}

beforeEach(() => {
  loadRemoteModule.mockReset();
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("ensureDefaultNav", () => {
  it("stores the menu the app's Nav module returns", async () => {
    loadRemoteModule.mockResolvedValue({ default: async () => sections });
    const { ensureDefaultNav, embeddedApp } = await load();

    ensureDefaultNav(app);
    await settle();

    expect(loadRemoteModule).toHaveBeenCalledWith("demo", app.remoteEntryUrl, "Nav");
    expect(embeddedApp.getState().defaultNavs.demo).toEqual(sections);
  });

  it("leaves no menu when the module cannot be loaded, and says so in the console", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    loadRemoteModule.mockRejectedValue(new Error("unreachable"));
    const { ensureDefaultNav, embeddedApp } = await load();

    ensureDefaultNav(app);
    await settle();

    expect(embeddedApp.getState().defaultNavs.demo).toBeUndefined();
    expect(warn).toHaveBeenCalledOnce();
  });

  it("leaves no menu when the Nav module throws", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    loadRemoteModule.mockResolvedValue({
      default: async () => {
        throw new Error("config could not be read");
      },
    });
    const { ensureDefaultNav, embeddedApp } = await load();

    ensureDefaultNav(app);
    await settle();

    expect(embeddedApp.getState().defaultNavs.demo).toBeUndefined();
  });

  it("leaves no menu when the module's default export is not a function", async () => {
    loadRemoteModule.mockResolvedValue({ default: sections });
    const { ensureDefaultNav, embeddedApp } = await load();

    ensureDefaultNav(app);
    await settle();

    expect(embeddedApp.getState().defaultNavs.demo).toBeUndefined();
  });

  it("drops a malformed menu rather than storing it", async () => {
    loadRemoteModule.mockResolvedValue({ default: async () => [null] });
    const { ensureDefaultNav, embeddedApp } = await load();

    ensureDefaultNav(app);
    await settle();

    expect(embeddedApp.getState().defaultNavs.demo).toBeUndefined();
  });

  it("fetches only once, however often it is asked", async () => {
    loadRemoteModule.mockResolvedValue({ default: async () => sections });
    const { ensureDefaultNav } = await load();

    ensureDefaultNav(app);
    ensureDefaultNav(app);
    await settle();
    ensureDefaultNav(app);
    await settle();

    expect(loadRemoteModule).toHaveBeenCalledOnce();
  });

  it("does not try again after a failure", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    loadRemoteModule.mockRejectedValue(new Error("unreachable"));
    const { ensureDefaultNav } = await load();

    ensureDefaultNav(app);
    await settle();
    ensureDefaultNav(app);
    await settle();

    expect(loadRemoteModule).toHaveBeenCalledOnce();
  });

  it("fetches nothing for an app with no address", async () => {
    const { ensureDefaultNav } = await load();

    ensureDefaultNav({ ...app, remoteEntryUrl: "" });
    await settle();

    expect(loadRemoteModule).not.toHaveBeenCalled();
  });

  it("asks once per app", async () => {
    loadRemoteModule.mockResolvedValue({ default: async () => sections });
    const { ensureDefaultNav, embeddedApp } = await load();

    ensureDefaultNav(app);
    ensureDefaultNav({ ...app, id: "other", remoteEntryUrl: "https://other.example.com/remoteEntry.js" });
    await settle();

    expect(loadRemoteModule).toHaveBeenCalledTimes(2);
    expect(Object.keys(embeddedApp.getState().defaultNavs).sort()).toEqual(["demo", "other"]);
  });
});

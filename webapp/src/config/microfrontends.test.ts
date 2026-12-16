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

const originalConfig = window.config;
afterEach(() => {
  window.config = originalConfig;
});

// The registry reads window.config when it loads, so each case loads it fresh.
async function load(config: Record<string, unknown>) {
  vi.resetModules();
  window.config = config as unknown as Window["config"];
  return import("./microfrontends");
}

describe("microfrontends", () => {
  it("lists an app as connected only when its remoteEntry.js is set", async () => {
    expect((await load({})).connectedEmbeddedApps).toEqual([]);
    const { connectedEmbeddedApps } = await load({ ONE_WSO2_MICROFRONTENDS: { csm: "https://csm.test/remoteEntry.js" } });
    expect(connectedEmbeddedApps.map((a) => a.remoteEntryUrl)).toEqual(["https://csm.test/remoteEntry.js"]);
  });

  it("still reads CSM's older key, and the map wins when both are set", async () => {
    expect((await load({ ONE_WSO2_CSM_REMOTE_ENTRY_URL: "https://old.test/remoteEntry.js" })).connectedEmbeddedApps[0]?.remoteEntryUrl).toBe(
      "https://old.test/remoteEntry.js",
    );
    const both = await load({
      ONE_WSO2_CSM_REMOTE_ENTRY_URL: "https://old.test/remoteEntry.js",
      ONE_WSO2_MICROFRONTENDS: { csm: "https://new.test/remoteEntry.js" },
    });
    expect(both.connectedEmbeddedApps[0]?.remoteEntryUrl).toBe("https://new.test/remoteEntry.js");
  });

  it("finds the app mounted at or above a path, and nothing for a lookalike", async () => {
    const { embeddedAppForPath } = await load({});
    expect(embeddedAppForPath("/csm")?.id).toBe("csm");
    expect(embeddedAppForPath("/csm/cases/1")?.id).toBe("csm");
    expect(embeddedAppForPath("/csmx")).toBeUndefined();
    expect(embeddedAppForPath("/customer-success")).toBeUndefined();
  });

  it("declares the same perspective as each app's OTHER_APPS entry", async () => {
    const { EMBEDDED_APPS } = await load({});
    const { OTHER_APPS } = await import("@constants/otherApps");
    for (const app of EMBEDDED_APPS) {
      expect(OTHER_APPS.find((o) => o.id === app.id)?.perspective, app.id).toBe(app.perspective);
    }
  });

  it("matches a path at or under a base path, not one that only starts with it", async () => {
    const { isAtOrUnderPath } = await load({});
    expect(isAtOrUnderPath("/csm", "/csm")).toBe(true);
    expect(isAtOrUnderPath("/csm/cases/1", "/csm")).toBe(true);
    expect(isAtOrUnderPath("/csmx", "/csm")).toBe(false);
  });
});

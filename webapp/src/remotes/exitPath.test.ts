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
import { describe, expect, it, vi } from "vitest";

vi.mock("@config/landingConfig", () => ({
  landingPath: () => "/me",
  landingPathFor: () => "/me",
}));
vi.mock("@constants/perspectives", () => ({
  findPerspectiveByKey: (key: string) =>
    key === "customer-success" ? { key, path: "/customer-success", forwardsToFirstItem: true } : undefined,
}));

import { exitPath } from "./exitPath";

const csm = {
  id: "csm",
  label: "CSM Portal",
  shortLabel: "CSM",
  basePath: "/csm",
  perspective: "customer-success",
  remoteEntryUrl: "https://csm.test/remoteEntry.js",
  exchangeScopes: ["openid"],
  fallbackUrl: "",
};

describe("exitPath", () => {
  it("goes to the person's landing page", () => {
    expect(exitPath(csm, "/finance")).toBe("/finance");
  });

  it("goes to the default landing when the landing is the app itself", () => {
    expect(exitPath(csm, "/csm")).toBe("/me");
    expect(exitPath(csm, "/csm/dashboard")).toBe("/me");
  });

  it("goes to the default landing when the landing perspective opens on the app", () => {
    expect(exitPath(csm, "/customer-success")).toBe("/me");
  });

  it("keeps a landing that only starts with the same letters", () => {
    expect(exitPath(csm, "/csmx")).toBe("/csmx");
  });
});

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

import { allowedTokenRequest } from "./tokenRequest";

const app = { label: "CSM Portal", exchangeScopes: ["openid", "email", "groups", "profile", "roles"] };
const check = (request: Parameters<typeof allowedTokenRequest>[0]) => allowedTokenRequest(request, app);

describe("allowedTokenRequest", () => {
  it("lets through the client id CSM names, with scopes on the list", () => {
    const request = { clientId: "csm-client", scopes: ["openid", "email", "groups", "profile", "roles"] };
    expect(check(request)).toBe(request);
    expect(check({ clientId: "csm-client", scopes: ["openid"] })).toMatchObject({ scopes: ["openid"] });
  });

  it("keeps the token a backend refused, so it is not handed back", () => {
    expect(check({ clientId: "csm-client", scopes: ["openid"], rejectedToken: "old" }).rejectedToken).toBe(
      "old",
    );
  });

  it("refuses a request that names no client id", () => {
    expect(() => check({ clientId: "", scopes: ["openid"] })).toThrow(/client id/);
    expect(() => check({ clientId: "   ", scopes: ["openid"] })).toThrow(/client id/);
  });

  it("refuses a scope that is not on CSM's list, and names it", () => {
    expect(() => check({ clientId: "csm-client", scopes: ["openid", "internal_org_user_mgt_list"] })).toThrow(
      /internal_org_user_mgt_list/,
    );
  });
});

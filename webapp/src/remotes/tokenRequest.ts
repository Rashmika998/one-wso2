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
import type { TokenExchangeRequest } from "@api/tokenExchange";
import type { EmbeddedAppConfig } from "@config/microfrontends";

/**
 * What a loaded app may be given a token for. The client id is the app's to
 * name: it comes from the config the app's own deployment serves, so it is not
 * repeated in this app's config. The scopes are checked against the app's
 * `exchangeScopes`, so a token exchanged for it never carries more.
 *
 * @returns The request unchanged, when it is allowed.
 * @throws When it names no client id, or a scope off the list.
 */
export function allowedTokenRequest(
  request: TokenExchangeRequest,
  app: Pick<EmbeddedAppConfig, "label" | "exchangeScopes">,
): TokenExchangeRequest {
  if (!request.clientId.trim()) {
    throw new Error("A token exchange needs the client id of the application it is for.");
  }
  const refused = request.scopes.filter((scope) => !app.exchangeScopes.includes(scope));
  if (refused.length > 0) {
    throw new Error(`These scopes are not allowed for ${app.label}: ${refused.join(", ")}`);
  }
  return request;
}

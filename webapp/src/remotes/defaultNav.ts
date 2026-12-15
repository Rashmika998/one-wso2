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

import type { EmbeddedAppConfig } from "@config/microfrontends";
import { loadRemoteModule } from "./remoteComponent";
import { embeddedApp, type EmbeddedNavItem } from "./embeddedApp";

const requested = new Set<string>();

/**
 * Fetches an app's menu from its "Nav" module, once, so the rail can list the
 * app's sections before the app is opened. Only that module and the app's
 * config are downloaded, not the app itself. A build without the module, or
 * one that cannot be reached, leaves the app's single rail row.
 */
export function ensureDefaultNav(app: EmbeddedAppConfig): void {
  if (requested.has(app.id) || !app.remoteEntryUrl) return;
  requested.add(app.id);
  loadRemoteModule<{ default?: unknown }>(app.id, app.remoteEntryUrl, "Nav")
    .then(async (module) => {
      if (typeof module.default !== "function") return;
      const items: unknown = await (module.default as () => Promise<EmbeddedNavItem[]>)();
      if (Array.isArray(items)) embeddedApp.setDefaultNav(app.id, items as EmbeddedNavItem[]);
    })
    .catch((error: unknown) => {
      console.warn(`${app.label}'s menu could not be loaded; the rail lists it as one row.`, error);
    });
}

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

import { landingPath, landingPathFor } from "@config/landingConfig";
import type { EmbeddedAppConfig } from "@config/microfrontends";
import { findPerspectiveByKey } from "@constants/perspectives";

/** True when `path` is `base` or a page under it. */
function isAtOrUnder(path: string, base: string): boolean {
  return path === base || path.startsWith(`${base}/`);
}

/**
 * Where "Back to One App" goes: the person's landing page, unless that leads
 * straight back into the loaded app, in which case the default landing. That
 * is the app's own path, or the perspective that lists it when that
 * perspective opens on its first row (Customer Success opens on CSM).
 */
export function exitPath(app: EmbeddedAppConfig, landing: string = landingPath()): string {
  const perspective = findPerspectiveByKey(app.perspective);
  const leadsIntoApp =
    isAtOrUnder(landing, app.basePath) ||
    Boolean(perspective?.forwardsToFirstItem && perspective.path && isAtOrUnder(landing, perspective.path));
  return leadsIntoApp ? landingPathFor(undefined) : landing;
}

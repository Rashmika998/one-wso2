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
import type { PerspectiveSection } from "@constants/perspectives";
import { withEmbeddedMenu } from "./embeddedMenu";

const csmRow: PerspectiveSection = { id: "other-app:csm", label: "CSM Portal", path: "/csm" };
const otherRow: PerspectiveSection = { id: "other-app:explorecs", label: "ExploreCS", externalUrl: "https://example.test" };

describe("withEmbeddedMenu", () => {
  it("leaves the rail alone until an app's menu is known", () => {
    expect(withEmbeddedMenu([csmRow, otherRow], [])).toEqual([csmRow, otherRow]);
    expect(withEmbeddedMenu([csmRow, otherRow], [{ basePath: "/csm", items: [] }])).toEqual([csmRow, otherRow]);
  });

  it("leaves a row alone when the menu is another app's", () => {
    const menus = [{ basePath: "/other", items: [{ id: "a", label: "A", path: "/a" }] }];
    expect(withEmbeddedMenu([csmRow, otherRow], menus)).toEqual([csmRow, otherRow]);
  });

  it("turns the CSM row into a group of CSM's sections, under /csm", () => {
    const [group, other] = withEmbeddedMenu(
      [csmRow, otherRow],
      [
        {
          basePath: "/csm",
          items: [
            { id: "dashboard", label: "Dashboards", path: "/dashboard" },
            { id: "support", label: "Support", path: "/support" },
          ],
        },
      ],
    );
    expect(group).toMatchObject({ id: "other-app:csm", label: "CSM Portal", alwaysGroup: true });
    expect(group.path).toBeUndefined();
    expect(group.children).toEqual([
      expect.objectContaining({ id: "other-app:csm.dashboard", label: "Dashboards", path: "/csm/dashboard" }),
      expect.objectContaining({ id: "other-app:csm.support", label: "Support", path: "/csm/support" }),
    ]);
    expect(other).toBe(otherRow);
  });

  it("leaves a row the caller cannot see as it is, so it stays hidden", () => {
    const menus = [{ basePath: "/csm", items: [{ id: "dashboard", label: "Dashboards", path: "/dashboard" }] }];
    const [row] = withEmbeddedMenu([csmRow], menus, () => false);
    expect(row).toBe(csmRow);
  });
});

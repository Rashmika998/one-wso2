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

import type { PerspectiveSection } from "@constants/perspectives";
import type { EmbeddedNavItem } from "@/remotes/embeddedApp";
import { safeIcon } from "@/remotes/SafeIcon";

/** A loaded app's menu, with where the app is mounted. */
export interface EmbeddedMenu {
  /** Where the app is mounted in this app ("/csm"); its rail row routes here. */
  basePath: string;
  /**
   * The app's top-level sections. Each item's `path` is inside the app, without
   * `basePath` ("/dashboard"); the rail joins the two ("/csm/dashboard").
   */
  items: readonly EmbeddedNavItem[];
}

/**
 * A perspective's rail with loaded apps' own menus in it. An app's row (the one
 * routing to where it is mounted, "CSM Portal" → /csm) becomes a group of its
 * sections, the way Echo is a group under Sales. An app whose menu is not known
 * yet keeps its single row.
 *
 * A row the caller cannot see stays as it is (and so stays hidden): the rail
 * checks a group only through its rows, and the group's rows are new ids no
 * visibility rule names, so turning a hidden row into a group would show it.
 *
 * @param sections - The perspective's rail sections.
 * @param menus - The menus known so far, each with its app's base path.
 * @param canShow - Whether the caller may see a row (the rail's own check).
 * @returns The sections, with each known, visible app's row as a group.
 */
export function withEmbeddedMenu(
  sections: readonly PerspectiveSection[],
  menus: readonly EmbeddedMenu[],
  canShow: (section: PerspectiveSection) => boolean = () => true,
): PerspectiveSection[] {
  const known = menus.filter((menu) => menu.items.length > 0);
  if (known.length === 0) return [...sections];
  return sections.map((section) => {
    const menu = known.find((m) => m.basePath === section.path);
    return !menu || !canShow(section)
      ? section
      : {
          id: section.id,
          label: section.label,
          icon: section.icon,
          alwaysGroup: true,
          children: menu.items.map((item) => ({
            id: `${section.id}.${item.id}`,
            label: item.label,
            // Both apps draw icons from the same library, so CSM's icon is drawn as it is.
            // Drawn guarded: the rail sits outside any page error boundary.
            icon: item.icon ? (safeIcon(item.icon) as PerspectiveSection["icon"]) : undefined,
            path: `${menu.basePath}${item.path}`,
          })),
        };
  });
}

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


import type { AppResult } from "./appSearch";
import type { EmbeddedSearchResult } from "@/remotes/embeddedApp";

/** How many related screens the dropdown lists; the results page has the rest. */
export const SUGGESTED_SCREENS = 5;

/**
 * How many of a loaded app's own results (CSM's) the dropdown lists, in the
 * order the app ranks them, so this app's rows, "Show all results" and
 * Ask Novera stay in view below them.
 */
export const SUGGESTED_EMBEDDED_RESULTS = 5;

/** One row of the dropdown: an app or screen to open, or "Show all results". */
export interface Suggestion {
  id: string;
  /** What the row opens; null for "Show all results", "Ask Novera" and an embedded app's result. */
  entry: AppResult | null;
  /**
   * What the row is: the best match, a suggested screen, "all results", "ask Novera",
   * or an "embedded" result from an app loaded inside One WSO2.
   */
  kind: "best" | "screen" | "all" | "novera" | "embedded";
  /** A result from the app loaded inside One WSO2 (CSM), for kind "embedded". */
  embedded?: EmbeddedSearchResult;
}

/**
 * The dropdown's rows, in order: the Best Match, its first SUGGESTED_SCREENS
 * related screens, "Show all results", and last "Ask Novera".
 * The top bar's ↑/↓ and Enter move through these, so the order here is the
 * keyboard order.
 */
export function suggestionsFor(primaryApp: AppResult | null, subApps: readonly AppResult[]): Suggestion[] {
  const rows: Suggestion[] = [];
  if (primaryApp) rows.push({ id: `best-${primaryApp.id}`, entry: primaryApp, kind: "best" });
  for (const s of subApps.slice(0, SUGGESTED_SCREENS)) rows.push({ id: `screen-${s.id}`, entry: s, kind: "screen" });
  rows.push({ id: "all", entry: null, kind: "all" });
  rows.push({ id: "novera", entry: null, kind: "novera" });
  return rows;
}

/** The id of a row's element, for the search field's aria-activedescendant. */
export const suggestionDomId = (listId: string, index: number) => `${listId}-option-${index}`;

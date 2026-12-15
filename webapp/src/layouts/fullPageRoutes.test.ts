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
import { isEdgeToEdgeLocation, isEmbeddedAppLocation, isFullPageLocation, isRaillessLocation } from "./fullPageRoutes";

describe("isFullPageLocation", () => {
  it("drops the shell for an entry read as an article", () => {
    expect(isFullPageLocation({ pathname: "/knowledge/today-i-learned/abc", search: "?view=article" })).toBe(true);
  });

  it("keeps it for the same entry read inside One WSO2", () => {
    expect(isFullPageLocation({ pathname: "/knowledge/today-i-learned/abc", search: "" })).toBe(false);
    expect(isFullPageLocation({ pathname: "/knowledge/today-i-learned/abc", search: "?view=other" })).toBe(false);
  });

  it("keeps the shell for CSM, which fills it instead", () => {
    expect(isFullPageLocation({ pathname: "/csm", search: "" })).toBe(false);
    expect(isFullPageLocation({ pathname: "/csm/cases/123", search: "?tab=activity" })).toBe(false);
  });
});

describe("isEmbeddedAppLocation", () => {
  it("is CSM and every page under it", () => {
    expect(isEmbeddedAppLocation({ pathname: "/csm" })).toBe(true);
    expect(isEmbeddedAppLocation({ pathname: "/csm/" })).toBe(true);
    expect(isEmbeddedAppLocation({ pathname: "/csm/cases/123" })).toBe(true);
  });

  it("is not a path that only starts with the same letters", () => {
    expect(isEmbeddedAppLocation({ pathname: "/csmx" })).toBe(false);
    expect(isEmbeddedAppLocation({ pathname: "/customer-success" })).toBe(false);
  });

  it("keeps it everywhere else, even with the same parameter", () => {
    expect(isFullPageLocation({ pathname: "/knowledge/today-i-learned", search: "?view=article" })).toBe(false);
    expect(isFullPageLocation({ pathname: "/me", search: "?view=article" })).toBe(false);
  });
});

describe("isRaillessLocation", () => {
  it("drops the side rail on the search results page, whatever the query", () => {
    expect(isRaillessLocation({ pathname: "/search" })).toBe(true);
    expect(isRaillessLocation({ pathname: "/search/" })).toBe(true);
  });

  it("keeps it on every app's pages, including ones that mention search", () => {
    expect(isRaillessLocation({ pathname: "/legal/nda" })).toBe(false);
    expect(isRaillessLocation({ pathname: "/me" })).toBe(false);
    expect(isRaillessLocation({ pathname: "/search/anything" })).toBe(false);
    expect(isRaillessLocation({ pathname: "/legal/search" })).toBe(false);
  });

  it("keeps the shell itself: the search page is not a full page", () => {
    expect(isFullPageLocation({ pathname: "/search", search: "?q=legal" })).toBe(false);
  });
});

describe("isEdgeToEdgeLocation", () => {
  it("gives Novera the content area edge to edge, with or without an open chat", () => {
    expect(isEdgeToEdgeLocation({ pathname: "/novera" })).toBe(true);
  });

  it("keeps the padding and scrolling for every other page", () => {
    expect(isEdgeToEdgeLocation({ pathname: "/legal/nda" })).toBe(false);
    expect(isEdgeToEdgeLocation({ pathname: "/novera-something" })).toBe(false);
    expect(isEdgeToEdgeLocation({ pathname: "/search" })).toBe(false);
  });
});

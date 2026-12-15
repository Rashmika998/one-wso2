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

import { matchPath } from "react-router";
import { NOVERA_PATH } from "@features/novera/noveraApp";
import { embeddedAppForPath } from "@config/microfrontends";
import { isTilArticleSearch, TIL_FEED_PATH } from "@features/til/util/tilArticleView";

/**
 * Locations AppLayout renders without its shell (top bar, rail, footer,
 * launcher, Ask Novera, tour): pages that bring their own frame. They still
 * sit behind AuthGuard, and AppLayout still wraps them in the idle timeout
 * and the session-expired prompt.
 *
 * Today that is a Today I Learned entry read as an article
 * (`/knowledge/today-i-learned/<id>?view=article`). A microfrontend is one
 * too, but only when its build cannot fill this shell: see isEmbeddedAppLocation.
 */
export function isFullPageLocation(location: { pathname: string; search: string }): boolean {
  return (
    matchPath(`${TIL_FEED_PATH}/:id`, location.pathname) !== null &&
    isTilArticleSearch(location.search)
  );
}

/**
 * Where an app loaded from its own deployment (EMBEDDED_APPS; CSM at `/csm`)
 * fills this shell. The top bar and the rail stay; the app takes the rest edge
 * to edge, with no padding or footer around it, and hands the rail its own
 * menu. A build that predates this draws its own header and sidebar, and is
 * then given the whole page instead (see embeddedApp's `modes`).
 */
export function isEmbeddedAppLocation(location: { pathname: string }): boolean {
  return embeddedAppForPath(location.pathname) !== undefined;
}

/**
 * Locations that keep the shell (top bar, footer…) but show no side rail.
 *
 * Today that is only the search results page (`/search?q=`). It searches every
 * app and lists the results in its own "Search Results" sections. No app owns
 * the route, so a rail would show whichever app the user was in last
 * (PerspectiveProvider falls back to it), e.g. Legal's NDA and Due Diligence
 * beside results for Finance and Sales.
 */
export function isRaillessLocation(location: { pathname: string }): boolean {
  return matchPath("/search", location.pathname) !== null;
}

/**
 * Locations whose page fills the content area edge to edge: no padding and no
 * scrolling of the area itself, which becomes the box the page is laid out in
 * (position: relative). The page scrolls its own parts.
 *
 * Today that is only Novera (`/novera`), an app like any other: the top bar and
 * its side rail (New chat and the saved chats) stay, and the conversation fills
 * the rest, with its own scrolling message list and the composer at the bottom.
 */
export function isEdgeToEdgeLocation(location: { pathname: string }): boolean {
  return matchPath(NOVERA_PATH, location.pathname) !== null;
}

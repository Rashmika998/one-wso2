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
import { useEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router";

// Keeps this app's router and a loaded app's router on the same page.
//
// The two write to one browser history but each only hears its own writes. A
// popstate is what both listen for, so either side announces a move by
// dispatching one, and the other reads the new address as it would after Back.
//
// `appAddress` is the address the loaded app last announced: when this app's
// router lands there, the app is already on it and is not told again, which is
// what stops the two from echoing each other. An address, not a "the app moved"
// flag: a flag could be left set when this app's router had already followed,
// and then swallowed the next move made here (a rail row needing a second click).

let appAddress: string | null = null;

type Address = Pick<Location, "pathname" | "search" | "hash">;

function addressOf(location: Address): string {
  return location.pathname + location.search + location.hash;
}

function announceMove(): void {
  window.dispatchEvent(new PopStateEvent("popstate", { state: window.history.state }));
}

/**
 * The loaded app moved (its `locationChanged()`): this app's router follows,
 * and with it the top bar, rail and pin button.
 *
 * @param location - Where the app now is; the browser's address by default.
 */
export function appMoved(location: Address = window.location): void {
  // Already announced: this app's router has been told, and has nothing new to follow.
  if (addressOf(location) === appAddress) return;
  appAddress = addressOf(location);
  announceMove();
}

/**
 * Tells the loaded app when this app's router moves (a rail row, a search
 * result, a pin), so its own router follows. A move the app itself announced
 * is not echoed back. Used by the page that renders the app, inside the router.
 */
export function useFollowHostMoves(): void {
  // An address announced by an earlier mount says nothing about this one.
  useEffect(() => {
    appAddress = null;
    return () => {
      appAddress = null;
    };
  }, []);
  const location = useLocation();
  const navigationType = useNavigationType();
  const lastKey = useRef(location.key);
  useEffect(() => {
    if (lastKey.current === location.key) return;
    lastKey.current = location.key;
    // Back or Forward: the browser has already told the app, as it told this router.
    if (navigationType === "POP") return;
    if (addressOf(location) === appAddress) return;
    appAddress = null;
    announceMove();
    // location.key changes on every navigation, and only then is there anything to announce.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key]);
}

/** Forgets the last announced address. Test seam. */
export function resetRouterSyncForTests(): void {
  appAddress = null;
}

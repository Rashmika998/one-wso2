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
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act, render } from "@testing-library/react";
import { useEffect } from "react";
import { MemoryRouter, useNavigate, type NavigateFunction } from "react-router";
import { appMoved, resetRouterSyncForTests, useFollowHostMoves } from "./routerSync";

// The two failure modes the sync guards against: an echo loop between the two
// routers, and a move made here swallowed after the app moved (a rail row
// needing a second click).

// The test drives this app's router through the navigate function the host hands out.
const handle: { navigate?: NavigateFunction } = {};
function Host() {
  const nav = useNavigate();
  useEffect(() => {
    handle.navigate = nav;
  }, [nav]);
  useFollowHostMoves();
  return null;
}
const navigate = (to: string) => handle.navigate!(to);

let popstates = 0;
const count = () => {
  popstates += 1;
};

function renderHost(path = "/csm/dashboard") {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Host />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  resetRouterSyncForTests();
  popstates = 0;
  window.addEventListener("popstate", count);
});
afterEach(() => {
  window.removeEventListener("popstate", count);
});

describe("router sync", () => {
  it("does not announce back a move the app made", () => {
    renderHost();
    // The app moved to /csm/cases; its announcement is the one popstate.
    act(() => appMoved({ pathname: "/csm/cases", search: "", hash: "" }));
    expect(popstates).toBe(1);
    // This app's router follows to the same address: nothing goes back.
    act(() => {
      navigate("/csm/cases");
    });
    expect(popstates).toBe(1);
  });

  it("does not announce the same address from the app twice", () => {
    renderHost();
    act(() => appMoved({ pathname: "/csm/cases", search: "", hash: "" }));
    act(() => appMoved({ pathname: "/csm/cases", search: "", hash: "" }));
    expect(popstates).toBe(1);
  });

  it("forgets the app's last address when its page closes, so a later mount is told", () => {
    const first = render(
      <MemoryRouter initialEntries={["/csm/dashboard"]}>
        <Host />
      </MemoryRouter>,
    );
    act(() => appMoved({ pathname: "/csm/cases", search: "", hash: "" }));
    expect(popstates).toBe(1);
    first.unmount();
    renderHost();
    // A new mount of the app lands on the address the earlier mount ended on.
    act(() => appMoved({ pathname: "/csm/cases", search: "", hash: "" }));
    expect(popstates).toBe(2);
  });

  it("announces a move made here exactly once", () => {
    renderHost();
    act(() => {
      navigate("/csm/support");
    });
    expect(popstates).toBe(1);
  });

  it("does not announce when nothing moved", () => {
    renderHost();
    expect(popstates).toBe(0);
  });

  it("announces a move made here after the app moved, not swallowing it", () => {
    renderHost();
    act(() => appMoved({ pathname: "/csm/cases", search: "", hash: "" }));
    act(() => {
      navigate("/csm/cases");
    });
    expect(popstates).toBe(1);
    // A rail row to somewhere else: the app must be told.
    act(() => {
      navigate("/csm/support");
    });
    expect(popstates).toBe(2);
  });

  it("does not announce Back or Forward, which the browser has already told the app", () => {
    renderHost();
    act(() => {
      navigate("/csm/cases");
    });
    act(() => {
      navigate("/csm/support");
    });
    expect(popstates).toBe(2);
    act(() => {
      handle.navigate!(-1);
    });
    expect(popstates).toBe(2);
  });

  it("announces a move here back to where the app last was, once something else came between", () => {
    renderHost();
    act(() => appMoved({ pathname: "/csm/cases", search: "", hash: "" }));
    act(() => {
      navigate("/csm/cases");
    });
    act(() => {
      navigate("/csm/support");
    });
    act(() => {
      navigate("/csm/cases");
    });
    expect(popstates).toBe(3);
  });
});

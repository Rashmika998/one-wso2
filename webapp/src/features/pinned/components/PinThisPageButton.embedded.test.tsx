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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import PinThisPageButton from "@features/pinned/components/PinThisPageButton";
import { __resetForTests, readEntries } from "@features/pinned/pinnedStore";
import { embeddedApp } from "@/remotes/embeddedApp";

// A page of a loaded app is named by the app (a case's subject, a menu
// page's name), which One App's registry knows nothing of.

vi.mock("@asgardeo/react", () => ({
  useAsgardeo: () => ({ isSignedIn: true }),
}));
// Who the user is; "loading" is the time before it is confirmed.
let identity: { status: string; sub?: string } = { status: "ready", sub: "user-under-test" };
vi.mock("@hooks/useAsgardeoSub", () => ({
  useAsgardeoSub: () => ({ state: identity, retry: () => {} }),
}));
vi.mock("@context/notifications/NotificationsContext", () => ({
  useNotifications: () => ({ showWarning: vi.fn() }),
}));

/** The app's own router moved the browser to `path`; the title it then sends is for that page. */
function appShows(path: string, title: string | null) {
  window.history.pushState({}, "", path);
  act(() => embeddedApp.setPageTitle(title));
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <PinThisPageButton />
    </MemoryRouter>,
  );
}

async function pin() {
  await userEvent.click(screen.getByRole("button", { name: /pin this page/i }));
  return readEntries().filter((e) => e.pinned);
}

beforeEach(() => {
  identity = { status: "ready", sub: "user-under-test" };
  localStorage.clear();
  __resetForTests();
});
afterEach(() => {
  act(() => embeddedApp.setPageTitle(null));
});

describe("pinning a page of a loaded app", () => {
  it("labels the pin with the app's name and the title the app gave the page", async () => {
    appShows("/csm/cases/1234", "Case 1234: Login fails");
    renderAt("/csm/cases/1234");

    const pins = await pin();

    expect(pins).toHaveLength(1);
    expect(pins[0].label).toBe("CSM Portal · Case 1234: Login fails");
    expect(pins[0].href).toBe("/csm/cases/1234");
  });

  it("follows a title the app sets after the button is drawn", async () => {
    window.history.pushState({}, "", "/csm/dashboard");
    renderAt("/csm/dashboard");
    act(() => embeddedApp.setPageTitle("Dashboard"));

    const pins = await pin();

    expect(pins[0].label).toBe("CSM Portal · Dashboard");
  });

  it("uses the route's own label when the app has given no title", async () => {
    window.history.pushState({}, "", "/csm/dashboard");
    renderAt("/csm/dashboard");

    const pins = await pin();

    expect(pins[0].label).not.toContain("·");
    expect(pins[0].href).toBe("/csm/dashboard");
  });

  it("does not give a page the title of the one before it, until the app sends its own", async () => {
    appShows("/csm/cases/1", "Case 1: Login fails");
    // The page moved (the host's address is new) but the app has not sent the new title yet.
    window.history.pushState({}, "", "/csm/cases/2");
    renderAt("/csm/cases/2");

    const pins = await pin();

    expect(pins[0].label).not.toContain("Login fails");
    expect(pins[0].href).toBe("/csm/cases/2");
  });

  it("uses a new title once the app sends it, even when it reads the same as before", async () => {
    appShows("/csm/cases/1", "Case");
    appShows("/csm/cases/2", "Case");
    renderAt("/csm/cases/2");

    const pins = await pin();

    expect(pins[0].label).toBe("CSM Portal · Case");
  });

  it("pins a page of the app only once the user is confirmed", async () => {
    identity = { status: "loading" };
    appShows("/csm/cases/1", "Case 1: Login fails");
    renderAt("/csm/cases/1");

    expect(await pin()).toHaveLength(0);
  });

  it("does not hold back a page that is not the app's while the user is unconfirmed", async () => {
    identity = { status: "loading" };
    renderAt("/finance/cc/history");

    expect(await pin()).toHaveLength(1);
  });

  it("ignores the app's title on a page that is not the app's", async () => {
    appShows("/finance/cc/history", "Case 1234: Login fails");
    renderAt("/finance/cc/history");

    const pins = await pin();

    expect(pins[0].label).toBe("Credit Card Expenses · History");
  });
});

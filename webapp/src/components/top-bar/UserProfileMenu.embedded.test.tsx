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

/**
 * The entries an open app adds to the profile menu: listed under the app's
 * name while its page is open, gone when it closes, and acting on the app.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TourProvider } from "@features/tour/TourProvider";
import { embeddedApp } from "@/remotes/embeddedApp";
import UserProfileMenu from "./UserProfileMenu";

vi.mock("@config/authConfig", () => ({
  authConfig: { myAccountUrl: "https://myaccount.example.test" },
}));
vi.mock("@hooks/useAsgardeoSub", () => ({
  useAsgardeoSub: () => ({ state: { status: "ready", sub: "user-under-test" }, retry: () => {} }),
}));
vi.mock("@asgardeo/react", () => ({
  useAsgardeo: () => ({ isSignedIn: true }),
}));
vi.mock("@hooks/useAsgardeoUser", () => ({
  useAsgardeoUser: () => ({ initials: "NK", email: "n@example.com", ready: true }),
}));
vi.mock("@hooks/useSecureSignOut", () => ({ useSecureSignOut: () => () => {} }));
vi.mock("@api/useUserInfo", () => ({
  useUserInfo: () => ({ data: undefined }),
}));

const onProfile = vi.fn();
const onPreferences = vi.fn();
const entries = [
  { id: "profile", label: "App profile", onSelect: onProfile },
  { id: "preferences", label: "App preferences", onSelect: onPreferences },
];

async function openMenu() {
  render(
    <TourProvider>
      <UserProfileMenu />
    </TourProvider>,
  );
  await userEvent.click(screen.getAllByRole("button")[0]);
  await screen.findByText("Take the tour");
}

afterEach(() => {
  act(() => {
    embeddedApp.setActiveApp(null);
    embeddedApp.setAccountMenu(null);
  });
  onProfile.mockReset();
  onPreferences.mockReset();
});

describe("the profile menu with an app open", () => {
  it("lists the app's entries under the app's name", async () => {
    embeddedApp.setActiveApp("csm");
    embeddedApp.setAccountMenu(entries);
    await openMenu();

    expect(screen.getByText("CSM Portal")).toBeInTheDocument();
    expect(screen.getByText("App profile")).toBeInTheDocument();
    expect(screen.getByText("App preferences")).toBeInTheDocument();
    // One App's own entries stay.
    expect(screen.getByText("Profile")).toBeInTheDocument();
    expect(screen.getByText("Log out")).toBeInTheDocument();
  });

  it("runs the entry that is chosen, and only that one", async () => {
    embeddedApp.setActiveApp("csm");
    embeddedApp.setAccountMenu(entries);
    await openMenu();

    await userEvent.click(screen.getByText("App preferences"));

    expect(onPreferences).toHaveBeenCalledOnce();
    expect(onProfile).not.toHaveBeenCalled();
  });

  it("shows nothing extra while no app's page is open, even if entries are left over", async () => {
    embeddedApp.setAccountMenu(entries);
    await openMenu();

    expect(screen.queryByText("CSM Portal")).not.toBeInTheDocument();
    expect(screen.queryByText("App profile")).not.toBeInTheDocument();
  });

  it("shows no heading when the open app has handed over no entries", async () => {
    embeddedApp.setActiveApp("csm");
    await openMenu();

    expect(screen.queryByText("CSM Portal")).not.toBeInTheDocument();
  });

  it("drops the entries when the app's page closes", async () => {
    embeddedApp.setActiveApp("csm");
    embeddedApp.setAccountMenu(entries);
    await openMenu();
    expect(screen.getByText("App profile")).toBeInTheDocument();

    act(() => embeddedApp.setActiveApp(null));

    expect(screen.queryByText("App profile")).not.toBeInTheDocument();
    expect(screen.queryByText("CSM Portal")).not.toBeInTheDocument();
  });

  it("leaves out an entry the app sent without a way to run it", async () => {
    embeddedApp.setActiveApp("csm");
    embeddedApp.setAccountMenu([
      ...entries,
      { id: "broken", label: "Broken entry" } as unknown as (typeof entries)[number],
    ]);
    await openMenu();

    expect(screen.getByText("App profile")).toBeInTheDocument();
    expect(screen.queryByText("Broken entry")).not.toBeInTheDocument();
  });
});

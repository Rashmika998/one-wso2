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
import TopBar from "@components/top-bar/TopBar";
import { embeddedApp, type EmbeddedSearchResult } from "@/remotes/embeddedApp";

// The search inside an app loaded from its own deployment (CSM at /csm): its
// results first under a chip with the app's short name, which can be removed
// and offered again.

const mockNavigate = vi.fn();
vi.mock("react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router")>();
  return { ...actual, useNavigate: () => mockNavigate };
});
vi.mock("@components/ask-novera/useSearchScreenGate", () => ({ useSearchScreenGate: () => () => undefined }));
vi.mock("@features/novera/NoveraChatWindow", () => ({ default: () => null }));
vi.mock("@config/authConfig", () => ({ authConfig: { myAccountUrl: "https://myaccount.example.test" } }));
vi.mock("@features/pinned/components/PinThisPageButton", () => ({ default: () => null }));
vi.mock("@hooks/useAsgardeoSub", () => ({
  useAsgardeoSub: () => ({ state: { status: "ready", sub: "user-under-test" }, retry: () => {} }),
}));
vi.mock("@api/useUserInfo", () => ({ useUserInfo: () => ({ data: { privileges: [987] }, isLoading: false }) }));
vi.mock("@components/top-bar/ThemeSelect", () => ({ default: () => null }));
vi.mock("@components/top-bar/UserProfileMenu", () => ({ default: () => null }));

const caseResult: EmbeddedSearchResult = { key: "case-1", kind: "case", label: "CS0001", sublabel: "A case", path: "/cases/1" };
const pageResult: EmbeddedSearchResult = { key: "page-dash", kind: "page", label: "Dashboards", path: "/dashboard" };

/** The open app (CSM), which answers searches as its bridge does on mount. */
function openCsm() {
  act(() => {
    embeddedApp.setActiveApp("csm");
    embeddedApp.setSearch(null);
  });
}

/** CSM's answer for a query. */
function csmAnswers(query: string, results: EmbeddedSearchResult[]) {
  act(() => embeddedApp.setSearch({ query, loading: false, results }));
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <TopBar onToggleWaffle={vi.fn()} waffleOpen={false} />
    </MemoryRouter>,
  );
}

const searchBox = () => screen.getByRole("combobox");
const selectedOption = () => screen.getAllByRole("option").find((o) => o.getAttribute("aria-selected") === "true");

beforeEach(() => {
  mockNavigate.mockClear();
  localStorage.clear();
});
afterEach(() => {
  act(() => {
    embeddedApp.setSearch(null);
    embeddedApp.setActiveApp(null);
  });
});

describe("TopBar search inside a loaded app", () => {
  it("searches the app first, shown by a chip, and hands it what is typed", async () => {
    openCsm();
    renderAt("/csm/dashboard");
    expect(screen.getByPlaceholderText("Search CSM or jump to…")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Searching CSM first/ })).toBeInTheDocument();
    await userEvent.type(searchBox(), "dash");
    expect(embeddedApp.getState().view.searchQuery).toBe("dash");
  });

  it("lists the app's results for the text first, and opens one under the app's path", async () => {
    openCsm();
    renderAt("/csm/dashboard");
    await userEvent.type(searchBox(), "dash");
    csmAnswers("dash", [caseResult, pageResult]);
    expect(screen.getByText("In CSM")).toBeInTheDocument();
    expect(screen.getByText("Everything else")).toBeInTheDocument();
    await userEvent.click(screen.getByText("CS0001"));
    expect(mockNavigate).toHaveBeenCalledWith("/csm/cases/1");
  });

  it("ignores results for an older text", async () => {
    openCsm();
    renderAt("/csm/dashboard");
    await userEvent.type(searchBox(), "dash");
    csmAnswers("da", [caseResult]);
    expect(screen.queryByText("CS0001")).not.toBeInTheDocument();
  });

  it("removing the chip searches every app, and the faded chip brings it back", async () => {
    openCsm();
    renderAt("/csm/dashboard");
    await userEvent.click(screen.getByRole("button", { name: /Searching CSM first/ }).querySelector("svg")!);
    expect(screen.getByPlaceholderText("Search apps")).toBeInTheDocument();
    expect(embeddedApp.getState().view.searchQuery).toBe("");
    await userEvent.click(screen.getByRole("button", { name: "Search CSM first" }));
    expect(screen.getByPlaceholderText("Search CSM or jump to…")).toBeInTheDocument();
  });

  it("Backspace in an empty box removes the chip", async () => {
    openCsm();
    renderAt("/csm/dashboard");
    await userEvent.click(searchBox());
    await userEvent.keyboard("{Backspace}");
    expect(screen.getByPlaceholderText("Search apps")).toBeInTheDocument();
  });

  it("drops the highlighted row when the chip is removed, since the rows change", async () => {
    openCsm();
    renderAt("/csm/dashboard");
    await userEvent.type(searchBox(), "dash");
    csmAnswers("dash", [caseResult, pageResult]);
    await userEvent.keyboard("{ArrowDown}");
    expect(searchBox()).toHaveAttribute("aria-activedescendant");
    await userEvent.click(screen.getByRole("button", { name: /Searching CSM first/ }).querySelector("svg")!);
    expect(searchBox()).not.toHaveAttribute("aria-activedescendant");
  });

  it("keeps the highlight on the row it was on when the app's results arrive in front of it", async () => {
    openCsm();
    renderAt("/csm/dashboard");
    await userEvent.type(searchBox(), "dash");
    await userEvent.keyboard("{ArrowDown}");
    // A row of One WSO2's own is highlighted before the app has answered.
    const before = selectedOption();
    expect(before).toBeDefined();
    csmAnswers("dash", [caseResult, pageResult]);
    // The app's results are listed first, and the highlight is still on the same row.
    expect(screen.getAllByRole("option")[0]).toHaveTextContent("CS0001");
    expect(selectedOption()?.textContent).toBe(before!.textContent);
    await userEvent.keyboard("{Enter}");
    expect(mockNavigate).toHaveBeenCalledTimes(1);
    expect(mockNavigate).not.toHaveBeenCalledWith("/csm/cases/1");
  });

  it("offers no chip for an app that never answers searches", () => {
    act(() => embeddedApp.setActiveApp("csm"));
    renderAt("/csm/dashboard");
    expect(screen.getByPlaceholderText("Search apps")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /CSM first/ })).not.toBeInTheDocument();
  });

  it("offers no chip outside the app", () => {
    openCsm();
    renderAt("/me");
    expect(screen.getByPlaceholderText("Search apps")).toBeInTheDocument();
  });
});

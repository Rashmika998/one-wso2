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
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { UserIcon } from "@wso2/oxygen-ui-icons-react";

// The rail collapses from a row at its foot, which took the top bar's menu
// button's place. Choosing it only toggles the rail; it never navigates.

const mockNavigate = vi.fn();
vi.mock("react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router")>();
  return { ...actual, useNavigate: () => mockNavigate };
});
vi.mock("@context/perspective/PerspectiveContext", () => ({
  useActivePerspective: () => ({
    key: "people",
    label: "People Ops",
    icon: UserIcon,
    path: "/people-ops",
    forwardsToFirstItem: true,
    sections: [{ id: "people-leave", label: "Leave", icon: UserIcon, path: "/people-ops/leave" }],
  }),
}));
vi.mock("./usePerspectiveVisibility", () => ({
  usePerspectiveVisibility: () => ({ resolveVisible: () => true }),
}));

import SideRail from "./SideRail";

function renderRail(collapsed: boolean, onToggleCollapsed?: () => void) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/people-ops/leave"]}>
        <SideRail collapsed={collapsed} onToggleCollapsed={onToggleCollapsed} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("SideRail's collapse row", () => {
  it("collapses the rail once per choice, without navigating", async () => {
    const toggle = vi.fn();
    renderRail(false, toggle);
    await userEvent.click(screen.getByText("Collapse"));
    expect(toggle).toHaveBeenCalledTimes(1);
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it("offers Expand on a collapsed rail, which toggles it back", async () => {
    const toggle = vi.fn();
    renderRail(true, toggle);
    await userEvent.click(screen.getByRole("button", { name: "Expand" }));
    expect(toggle).toHaveBeenCalledTimes(1);
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it("is not offered when nothing can collapse the rail", () => {
    renderRail(false);
    expect(screen.queryByText("Collapse")).not.toBeInTheDocument();
  });
});

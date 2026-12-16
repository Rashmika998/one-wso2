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

import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import type { EmbeddedAppConfig } from "@config/microfrontends";
import EmbeddedAppPage from "./EmbeddedAppPage";

// The page is what stands between a user and an app that is not set up or
// cannot be reached, so what it says then, and where its buttons lead, matter.

vi.mock("@asgardeo/react", () => ({
  useAsgardeo: () => ({ getAccessToken: async () => "token" }),
}));
vi.mock("@context/theme/ThemePreferenceContext", () => ({
  useThemePreference: () => ({ themeKey: "acrylicOrange" }),
}));
vi.mock("@components/waffle/WaffleOverlay", () => ({ default: () => null }));
// The exchange reads the sign-in config at load, which a test has none of.
vi.mock("@api/tokenExchange", () => ({ exchangeTokens: vi.fn() }));

// An app that is connected (it has a lazy component made at load) but whose
// code cannot be fetched.
vi.mock("@config/microfrontends", async (importOriginal) => {
  const original = await importOriginal<typeof import("@config/microfrontends")>();
  return {
    ...original,
    connectedEmbeddedApps: [
      ...original.connectedEmbeddedApps,
      {
        id: "unreachable",
        label: "Unreachable App",
        shortLabel: "UNR",
        basePath: "/unreachable",
        perspective: "customer-success",
        remoteEntryUrl: "https://unreachable.example.com/remoteEntry.js",
        exchangeScopes: ["openid"],
        fallbackUrl: "https://unreachable.example.com",
      },
    ],
  };
});
vi.mock("./remoteComponent", async () => {
  const { lazy } = await import("react");
  return {
    remoteComponent: () => lazy(() => Promise.reject(new Error("could not fetch the remote"))),
  };
});

const notConnected: EmbeddedAppConfig = {
  id: "not-set-up",
  label: "Not Set Up App",
  shortLabel: "NSU",
  basePath: "/not-set-up",
  perspective: "customer-success",
  remoteEntryUrl: "",
  exchangeScopes: ["openid"],
  fallbackUrl: "https://not-set-up.example.com",
};

const unreachable: EmbeddedAppConfig = {
  id: "unreachable",
  label: "Unreachable App",
  shortLabel: "UNR",
  basePath: "/unreachable",
  perspective: "customer-success",
  remoteEntryUrl: "https://unreachable.example.com/remoteEntry.js",
  exchangeScopes: ["openid"],
  fallbackUrl: "https://unreachable.example.com",
};

/** Shows where the router is, so a button's destination can be checked. */
function Where() {
  return <span data-testid="where">{useLocation().pathname}</span>;
}

function renderPage(app: EmbeddedAppConfig) {
  return render(
    <MemoryRouter initialEntries={[app.basePath]}>
      <Routes>
        <Route path={`${app.basePath}/*`} element={<EmbeddedAppPage app={app} />} />
        <Route path="*" element={null} />
      </Routes>
      <Where />
    </MemoryRouter>,
  );
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("EmbeddedAppPage when the app is not connected", () => {
  it("says so, without trying to load anything", () => {
    renderPage(notConnected);
    expect(screen.getByText(/Not Set Up App is not connected/i)).toBeInTheDocument();
    expect(screen.getByText(/remoteEntry\.js address is not set/i)).toBeInTheDocument();
  });

  it("does not offer the app's own address, which is only for an app that cannot be loaded", () => {
    renderPage(notConnected);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("offers a way back to One App", async () => {
    renderPage(notConnected);
    expect(screen.getByTestId("where").textContent).toBe("/not-set-up");
    await userEvent.click(screen.getByRole("button", { name: /back to one app/i }));
    // Left the app's path for the default landing.
    expect(screen.getByTestId("where").textContent).not.toMatch(/^\/not-set-up/);
  });
});

describe("EmbeddedAppPage when the app cannot be loaded", () => {
  it("shows a plain message and keeps the reason out of the page", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    renderPage(unreachable);
    expect(await screen.findByText(/Unreachable App could not be loaded/i)).toBeInTheDocument();
    expect(screen.queryByText(/could not fetch the remote/i)).not.toBeInTheDocument();
  });

  it("offers the app's own address in a new tab when it has one", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    renderPage(unreachable);
    const link = await screen.findByRole("link", { name: /open unreachable app in a new tab/i });
    expect(link).toHaveAttribute("href", "https://unreachable.example.com");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link.getAttribute("rel")).toContain("noopener");
  });

  it("offers no link when the app has no address of its own", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    renderPage({ ...unreachable, fallbackUrl: "" });
    await screen.findByText(/Unreachable App could not be loaded/i);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});

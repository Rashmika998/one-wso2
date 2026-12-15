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

// Preview flags on BEFORE the app code loads, as config.js does in the real app:
// the Switch-app list (PERSPECTIVES) reads them once, when it loads, so Amplify,
// the Swag Store and Legal → NDA exist only if their flags were on at that point.
// appSearch.preview.test.ts covers the flags-off case.
vi.hoisted(() => {
  window.config = {
    ...(window.config ?? {}),
    ONE_WSO2_PREVIEW_FEATURES: { amplify: true, nda: true, swagStore: true, quickquote: true, flightDeck: true },
  } as Window["config"];
});
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { MemoryRouter } from "react-router";
import AskNoveraPalette from "@components/ask-novera/AskNoveraPalette";
import TopBar from "@components/top-bar/TopBar";
import { suggestionsFor } from "@components/ask-novera/suggestionRows";
import { __resetForTests, togglePin } from "@features/pinned/pinnedStore";
import type { Capability } from "@constants/appMenu";

vi.mock("@features/novera/NoveraChatWindow", () => ({
  default: ({ open }: { open: boolean }) => (open ? <div role="dialog" aria-label="Novera chat window" /> : null),
}));

const mockNavigate = vi.fn();
// The Engagement App's access is asked of its backend; these tests do not need it.
vi.mock("@components/ask-novera/useSearchScreenGate", () => ({ useSearchScreenGate: () => () => undefined }));
vi.mock("react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router")>();
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

vi.mock("@config/authConfig", () => ({
  authConfig: { myAccountUrl: "https://myaccount.example.test" },
}));

vi.mock("@config/apiConfig", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@config/apiConfig")>();
  return {
    ...actual,
    csmUrl: "https://csm.example.test",
    isacUrl: "https://isac.example.test",
    isCsmConfigured: () => true,
    isIsacConfigured: () => true,
  };
});

vi.mock("@features/pinned/components/PinThisPageButton", () => ({
  default: () => null,
}));

vi.mock("@hooks/useAsgardeoSub", () => ({
  useAsgardeoSub: () => ({
    state: { status: "ready", sub: "user-under-test" },
    retry: () => {},
  }),
}));

const mockUserInfo = vi.fn();
vi.mock("@api/useUserInfo", () => ({
  useUserInfo: () => mockUserInfo(),
}));

vi.mock("@components/top-bar/ThemeSelect", () => ({
  default: () => <div data-testid="theme-select" />,
}));

vi.mock("@components/top-bar/UserProfileMenu", () => ({
  default: () => <div data-testid="user-profile-menu" />,
}));

const onClose = vi.fn();
const originalConfig = window.config;

beforeEach(() => {
  localStorage.clear();
  __resetForTests();
  onClose.mockClear();
  mockNavigate.mockClear();
  mockUserInfo.mockReturnValue({
    data: { privileges: [987] },
    isLoading: false,
  });
  window.config = {
    ...(originalConfig ?? {}),
    ONE_WSO2_PREVIEW_FEATURES: {
      amplify: true,
      nda: true,
      swagStore: true,
      quickquote: true,
      flightDeck: true,
    },
  } as Window["config"];
});

afterEach(() => {
  window.config = originalConfig;
});

/** Renders the palette inside MemoryRouter. */
function renderPalette(initialQuery = "", userCaps?: Set<Capability>) {
  return render(
    <MemoryRouter>
      <AskNoveraPalette
        onClose={onClose}
        initialQuery={initialQuery}
        userCaps={userCaps}
      />
    </MemoryRouter>,
  );
}

/** Renders TopBar inside MemoryRouter. */
function renderTopBar({ strict = false }: { strict?: boolean } = {}) {
  const ui = (
    <MemoryRouter>
      <TopBar
        onToggleWaffle={vi.fn()}
        waffleOpen={false}
      />
    </MemoryRouter>
  );
  // The app runs in StrictMode (main.tsx), which in development mounts every
  // effect twice; focus bugs that only show there need it here too.
  return render(strict ? <StrictMode>{ui}</StrictMode> : ui);
}

/** The Best Match card: the whole card is one button, named "Open <app>". */
const bestMatch = (app: string) => screen.getByRole("button", { name: `Open ${app}` });
/** The titles under "Related results", in order. */
function relatedTitles(): string[] {
  const list = screen.getByRole("list", { name: "Related apps" });
  return within(list)
    .getAllByRole("button")
    .map((b) => b.querySelector("p, span")?.textContent ?? b.textContent ?? "");
}

describe("AskNoveraPalette", () => {
  it("presents as a modal dialog with search input", () => {
    renderPalette();
    const dialog = screen.getByRole("dialog", { name: "Ask Novera app search" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveAttribute("aria-labelledby", "ask-novera-palette-title");
    // Without Novera (no onAskNovera), the placeholder doesn't invite a question.
    expect(screen.getByPlaceholderText("Search apps by name, description, or keyword...")).toBeInTheDocument();
  });

  it("falls back to a catalog entry that belongs to no app when it matches best (settings)", () => {
    renderPalette("settings");
    expect(screen.getByText("Settings & Preferences")).toBeInTheDocument();
    expect(bestMatch("Settings")).toBeInTheDocument();
  });

  it("lists pinned entries when query is empty", () => {
    togglePin({ kind: "page", id: "/me/my-team", label: "My Team", href: "/me/my-team" });
    renderPalette();
    expect(screen.getByRole("button", { name: "My Team" })).toBeInTheDocument();
  });

  it("closes on Escape key press", async () => {
    renderPalette();
    await userEvent.setup().keyboard("{Escape}");
    expect(onClose).toHaveBeenCalled();
  });

  it("closes when the back arrow button is clicked", async () => {
    renderPalette();
    const closeBtn = screen.getByRole("button", { name: "Close search" });
    await userEvent.setup().click(closeBtn);
    expect(onClose).toHaveBeenCalled();
  });

  it("shows the Switch-app app as Best Match, labelled App, with the matching screen first in Related results", () => {
    renderPalette("leave");
    expect(screen.getByText("Best Match")).toBeInTheDocument();
    expect(within(bestMatch("Me")).getByText("App")).toBeInTheDocument();
    expect(screen.getByText("Related results")).toBeInTheDocument();
    expect(relatedTitles()[0]).toBe("Leave");
  });

  it("opens the app from the Best Match card, and a screen from Related results", async () => {
    renderPalette("leave");
    const user = userEvent.setup();
    await user.click(bestMatch("Me"));
    expect(mockNavigate).toHaveBeenCalledWith("/me");
    expect(onClose).toHaveBeenCalled();
    mockNavigate.mockClear();
    await user.click(within(screen.getByRole("list", { name: "Related apps" })).getAllByRole("button")[0]);
    expect(mockNavigate).toHaveBeenCalledWith("/me/leave");
  });

  it("finds Procurement from a word people use for it, with no flag, and opens its Me screen", async () => {
    renderPalette("laptop");
    expect(relatedTitles()).toContain("Procurement");
    await userEvent.setup().click(within(screen.getByRole("list", { name: "Related apps" })).getByRole("button", { name: /^Procurement/ }));
    expect(mockNavigate).toHaveBeenCalledWith("/me/procurement");
  });

  it("finds Flight Deck by name and opens its Home", async () => {
    renderPalette("flight deck");
    await userEvent.setup().click(screen.getByRole("button", { name: /^Flight Deck The sales content hub/ }));
    expect(mockNavigate).toHaveBeenCalledWith("/sales/flight-deck");
    expect(onClose).toHaveBeenCalled();
  });

  it("finds Flight Deck from a word people use for it, such as library or decks", () => {
    for (const word of ["flightdeck", "content library", "decks"]) {
      const { unmount } = renderPalette(word);
      expect(screen.getByRole("button", { name: /^Flight Deck The sales content hub/ })).toBeInTheDocument();
      unmount();
    }
  });

  it("does not list Flight Deck while its flag is off", () => {
    window.config = { ...(originalConfig ?? {}), ONE_WSO2_PREVIEW_FEATURES: {} } as Window["config"];
    renderPalette("flight deck");
    expect(screen.queryByRole("button", { name: /The sales content hub/ })).not.toBeInTheDocument();
  });

  it("gives Flight Deck one entry for itself, with none for My Board or Must-reads", () => {
    renderPalette("my board");
    expect(screen.queryByRole("button", { name: /My Board/i })).not.toBeInTheDocument();
    const { unmount } = renderPalette("must-reads");
    expect(screen.queryByRole("button", { name: /Must-reads/i })).not.toBeInTheDocument();
    unmount();
  });

  it.each([
    ["finance", "Finance", "Overview"],
    ["amplify", "Amplify", "Celebrate"],
    ["amplidy", "Amplify", "Celebrate"], // typo tolerance (scoreEntry edit distance)
    ["til", "Knowledge", "Today I Learned"],
    // The matching screen inside the Repo Management group, not the group's first screen.
    ["repository requests", "Digital Operations", "Repo Management › My Requests"],
    ["github settings", "Digital Operations", "GitHub Settings"], // domain-gated: shown to everyone, as upstream
    ["claim approval", "Finance", "Claim Approval"],
    ["ad campaigns", "Marketing Ops", "Ad Campaigns"],
    ["corporate cards", "Finance", "Credit Card Expenses"],
    ["cafeteria", "Me", "Cafeteria"],
    ["promotions", "Me", "Promotion"],
    ["claims", "Me", "Claims"],
    ["swag", "Swag Store", "Shop"],
  ])('"%s" → Best Match %s, related results start with %s', (query, app, firstScreen) => {
    renderPalette(query);
    expect(bestMatch(app)).toBeInTheDocument();
    expect(relatedTitles()[0]).toBe(firstScreen);
  });

  it("finds Legal for nda and legal, with NDA and Due Diligence as related results", () => {
    renderPalette("nda");
    expect(bestMatch("Legal")).toBeInTheDocument();
    expect(relatedTitles()).toEqual(expect.arrayContaining(["NDA", "Due Diligence"]));
  });

  it("finds CSM and opens it in an external tab", async () => {
    const windowOpenSpy = vi.spyOn(window, "open").mockImplementation(() => null);
    renderPalette("csm");
    await userEvent.setup().click(bestMatch("CSM"));
    expect(windowOpenSpy).toHaveBeenCalledWith(expect.stringContaining("csm"), "_blank", "noopener,noreferrer");
    windowOpenSpy.mockRestore();
  });

  it("prioritizes Partner Due Diligence for partner finance (admin)", () => {
    renderPalette("partner finance", new Set<Capability>(["employee", "admin"]));
    expect(bestMatch("Finance")).toBeInTheDocument();
    expect(relatedTitles()[0]).toBe("Due Diligence");
  });

  it("prioritizes Credit Card Expenses for credit card (lead)", () => {
    renderPalette("credit card", new Set<Capability>(["employee", "lead"]));
    expect(bestMatch("Finance")).toBeInTheDocument();
    expect(relatedTitles()[0]).toBe("Credit Card Expenses");
  });

  it("keeps People App admin reports hidden from standard employees", () => {
    renderPalette("resignations");
    expect(screen.queryByText("Resignations")).not.toBeInTheDocument();
    expect(screen.getByText(/No apps found matching/)).toBeInTheDocument();
  });

  it("suppresses admin-only apps for standard users lacking admin capability", () => {
    renderPalette("active employees", new Set<Capability>(["employee"]));
    expect(screen.queryByText("Active Employees")).not.toBeInTheDocument();
  });

  it("displays admin-only screens for users with admin capability", () => {
    renderPalette("active employees", new Set<Capability>(["employee", "admin"]));
    expect(bestMatch("People Ops")).toBeInTheDocument();
    // Active Employees is the first screen of People Ops' Reports group, so it's
    // found as the group's card, which opens it.
    expect(relatedTitles()[0]).toBe("Reports");
  });

  it("navigates to banking administration for admins", async () => {
    renderPalette("banking admin", new Set<Capability>(["employee", "admin"]));
    expect(relatedTitles()[0]).toBe("Banking");
    await userEvent.setup().click(within(screen.getByRole("list", { name: "Related apps" })).getAllByRole("button")[0]);
    expect(mockNavigate).toHaveBeenCalledWith("/banking/admin");
  });

  it("shows clean empty state with polite status announcement when query matches no apps", () => {
    renderPalette("nonexistentxyzquery");
    expect(screen.getByText(/No apps found matching/)).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(/No apps found matching/);
  });
});

describe("TopBar Search Integration", () => {
  it("renders centered search bar in TopBar", () => {
    renderTopBar();
    expect(screen.getByPlaceholderText("Search apps")).toBeInTheDocument();
  });

  // Suggestions as you type: a dropdown under the search field, over the page.
  const suggestionsList = () => screen.getByRole("listbox", { name: "Search suggestions" });

  it("shows suggestions in a dropdown as you type; the page is not covered", async () => {
    renderTopBar();
    const user = userEvent.setup();
    await user.click(screen.getByPlaceholderText("Search apps"));
    await user.keyboard("leave");
    expect(within(suggestionsList()).getByText("Best Match")).toBeInTheDocument();
    expect(within(suggestionsList()).getByText("Me")).toBeInTheDocument();
    expect(within(suggestionsList()).getByText("Related results")).toBeInTheDocument();
    // No full-screen search: the page behind stays as it is.
    expect(screen.queryByRole("dialog", { name: "Ask Novera app search" })).not.toBeInTheDocument();
  });

  it("a Best Match outside any app shows its own icon and no App tag", async () => {
    renderTopBar();
    const user = userEvent.setup();
    await user.click(screen.getByPlaceholderText("Search apps"));
    // Settings & Preferences belongs to no Switch-app app.
    await user.keyboard("preferences");
    const best = within(suggestionsList()).getAllByRole("option")[0];
    expect(best).toHaveTextContent("Settings & Preferences");
    expect(within(best).queryByText("App")).not.toBeInTheDocument();
  });

  it("with nothing matched, says so and still offers Show all results and Ask Novera", async () => {
    renderTopBar();
    const user = userEvent.setup();
    await user.click(screen.getByPlaceholderText("Search apps"));
    await user.keyboard("zzqx");
    expect(within(suggestionsList()).getByText(/No apps found matching “zzqx”/)).toBeInTheDocument();
    const options = within(suggestionsList()).getAllByRole("option");
    expect(options).toHaveLength(2);
    expect(options[0]).toHaveTextContent("Show all results for “zzqx”");
    expect(options[1]).toHaveTextContent("Ask Novera “zzqx”");
  });

  it("an empty field opens nothing, on focus, with the arrow keys or with Enter", async () => {
    renderTopBar();
    const user = userEvent.setup();
    const input = screen.getByPlaceholderText("Search apps");
    await user.click(input);
    await user.keyboard("{ArrowDown}{ArrowUp}{Enter}");
    expect(screen.queryByRole("listbox", { name: "Search suggestions" })).not.toBeInTheDocument();
    expect(input).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("dialog", { name: "Ask Novera app search" })).not.toBeInTheDocument();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it("the field is the app search's combobox, named Search apps", () => {
    renderTopBar();
    expect(screen.getByRole("combobox", { name: "Search apps" })).toBe(screen.getByPlaceholderText("Search apps"));
  });

  it("the listbox holds only list items; its section headings are not options", async () => {
    renderTopBar();
    const user = userEvent.setup();
    await user.click(screen.getByPlaceholderText("Search apps"));
    await user.keyboard("leave");
    const list = suggestionsList();
    for (const child of Array.from(list.children)) expect(child.tagName).toBe("LI");
    for (const heading of ["Best Match", "Related results"]) {
      expect(within(list).getByText(heading)).toHaveAttribute("role", "presentation");
    }
    expect(within(list).queryByRole("option", { name: /Best Match|Related results/ })).not.toBeInTheDocument();
  });

  it("the dropdown follows the search field's width when the window resizes", async () => {
    renderTopBar();
    const user = userEvent.setup();
    await user.click(screen.getByPlaceholderText("Search apps"));
    await user.keyboard("leave");
    const popper = suggestionsList().closest<HTMLElement>("[role='tooltip']")!;
    // jsdom has no layout: a 0-wide field gets the minimum width.
    await waitFor(() => expect(popper.style.width).toBe("440px"));
    const rect = vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 620, 36));
    try {
      window.dispatchEvent(new Event("resize"));
      await waitFor(() => expect(popper.style.width).toBe("620px"));
    } finally {
      rect.mockRestore();
    }
  });

  it("keeps typing in the top-bar search field (StrictMode)", async () => {
    renderTopBar({ strict: true });
    const user = userEvent.setup();
    const input = screen.getByPlaceholderText("Search apps");
    await user.click(input);
    await user.keyboard("legal");
    expect(input).toHaveValue("legal");
    expect(input).toHaveFocus();
  });

  it('labels an app Best Match as "App"', async () => {
    renderTopBar();
    const user = userEvent.setup();
    await user.click(screen.getByPlaceholderText("Search apps"));
    await user.keyboard("legal");
    const best = within(suggestionsList()).getAllByRole("option")[0];
    expect(within(best).getByText("Legal")).toBeInTheDocument();
    expect(within(best).getByText("App")).toBeInTheDocument();
  });

  it("Enter with nothing highlighted opens the results page", async () => {
    renderTopBar();
    const user = userEvent.setup();
    await user.click(screen.getByPlaceholderText("Search apps"));
    await user.keyboard("leave{Enter}");
    expect(mockNavigate).toHaveBeenCalledWith("/search?q=leave");
  });

  it("↓ and Enter open the highlighted suggestion", async () => {
    renderTopBar();
    const user = userEvent.setup();
    await user.click(screen.getByPlaceholderText("Search apps"));
    await user.keyboard("leave{ArrowDown}");
    expect(within(suggestionsList()).getAllByRole("option")[0]).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{Enter}");
    expect(mockNavigate).toHaveBeenCalledWith("/me");
  });

  it("↑ with nothing highlighted picks the last row (Ask Novera)", async () => {
    renderTopBar();
    const user = userEvent.setup();
    await user.click(screen.getByPlaceholderText("Search apps"));
    await user.keyboard("leave{ArrowUp}");
    const options = within(suggestionsList()).getAllByRole("option");
    expect(options.at(-1)).toHaveTextContent("Ask Novera “leave”");
    expect(options.at(-1)).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{Enter}");
    expect(mockNavigate).toHaveBeenCalledWith("/novera", { state: { q: "leave" } });
  });

  it("clicking a related screen opens it, and Show all results opens the results page", async () => {
    renderTopBar();
    const user = userEvent.setup();
    await user.click(screen.getByPlaceholderText("Search apps"));
    await user.keyboard("leave");
    await user.click(within(suggestionsList()).getAllByRole("option")[1]);
    expect(mockNavigate).toHaveBeenCalledWith("/me/leave");

    mockNavigate.mockClear();
    await user.click(screen.getByPlaceholderText("Search apps"));
    await user.click(within(suggestionsList()).getByRole("option", { name: /Show all results for “leave”/ }));
    expect(mockNavigate).toHaveBeenCalledWith("/search?q=leave");
  });

  it("deleting the text closes the suggestions", async () => {
    renderTopBar();
    const user = userEvent.setup();
    await user.click(screen.getByPlaceholderText("Search apps"));
    await user.keyboard("x");
    await user.keyboard("{Backspace}");
    expect(screen.queryByRole("listbox", { name: "Search suggestions" })).not.toBeInTheDocument();
  });

  it("Escape closes the suggestions and empties the search bar", async () => {
    renderTopBar();
    const user = userEvent.setup();
    const input = screen.getByPlaceholderText("Search apps");
    await user.click(input);
    await user.keyboard("legal{Escape}");
    expect(screen.queryByRole("listbox", { name: "Search suggestions" })).not.toBeInTheDocument();
    expect(input).toHaveValue("");
    // Focus stays in the field, so typing can carry on.
    expect(input).toHaveFocus();
  });

  it("clears the search input when the clear button is clicked", async () => {
    renderTopBar();
    const user = userEvent.setup();
    const input = screen.getByPlaceholderText("Search apps");
    await user.click(input);
    await user.keyboard("expenses");
    await user.click(screen.getByRole("button", { name: "Clear search" }));
    expect(input).toHaveValue("");
    expect(screen.queryByRole("listbox", { name: "Search suggestions" })).not.toBeInTheDocument();
  });

  it("clicking the One WSO2 logo after a search empties the search bar", async () => {
    renderTopBar({ strict: true });
    const user = userEvent.setup();
    const input = screen.getByPlaceholderText("Search apps");
    await user.click(input);
    await user.keyboard("legal");
    await user.click(screen.getByRole("link", { name: "One App home" }));
    expect(input).toHaveValue("");
    expect(screen.queryByRole("listbox", { name: "Search suggestions" })).not.toBeInTheDocument();
  });

  it("on the results page, the search bar shows the text the results are for", () => {
    render(
      <MemoryRouter initialEntries={["/search?q=legal"]}>
        <TopBar onToggleWaffle={vi.fn()} waffleOpen={false} />
      </MemoryRouter>,
    );
    expect(screen.getByPlaceholderText("Search apps")).toHaveValue("legal");
  });

  it("has no sidebar toggle: the rail collapses from the button at its own foot", () => {
    renderTopBar();
    expect(screen.queryByRole("button", { name: /collapse sidebar|expand sidebar/i })).toBeNull();
  });

  it("focuses search input when Cmd+K or Ctrl+K is pressed", async () => {
    renderTopBar();
    const user = userEvent.setup();
    const input = screen.getByPlaceholderText("Search apps");
    expect(input).not.toHaveFocus();

    // Verify Cmd+K modifier (macOS)
    await user.keyboard("{Meta>}k{/Meta}");
    expect(input).toHaveFocus();

    input.blur();
    expect(input).not.toHaveFocus();

    // Verify Ctrl+K modifier (Windows/Linux)
    await user.keyboard("{Control>}k{/Control}");
    expect(input).toHaveFocus();
  });

  it("opens the overlay canvas when Cmd+K is pressed in a narrow (xs) layout", async () => {
    const originalWidth = window.innerWidth;
    window.innerWidth = 500;
    try {
      renderTopBar();
      const user = userEvent.setup();
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      await user.keyboard("{Meta>}k{/Meta}");
      expect(screen.getByRole("dialog", { name: "Ask Novera app search" })).toBeInTheDocument();
    } finally {
      window.innerWidth = originalWidth;
    }
  });
});

describe("AskNoveraPalette search: Enter searches, Novera is asked only when chosen", () => {
  function renderWithNovera(initialQuery: string, onAskNovera = vi.fn()) {
    render(
      <MemoryRouter>
        <AskNoveraPalette onClose={onClose} initialQuery={initialQuery} onAskNovera={onAskNovera} />
      </MemoryRouter>,
    );
    return onAskNovera;
  }

  it("Enter with no application matched opens the results page, as in the top bar, not Novera", async () => {
    const onAskNovera = renderWithNovera("quarterly offsite");
    expect(screen.getByText(/No apps found matching/)).toBeInTheDocument();
    // Enter doesn't ask Novera, so nothing says it does.
    expect(screen.queryByText("or press Enter")).not.toBeInTheDocument();
    await userEvent.setup().type(screen.getByPlaceholderText(/Search apps, or ask Novera/), "{Enter}");
    expect(mockNavigate).toHaveBeenCalledWith("/search?q=quarterly%20offsite");
    expect(onAskNovera).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it("the Ask Novera button hands the text to Novera", async () => {
    const onAskNovera = renderWithNovera("explain");
    // The Novera panel's button (the one in the search field is tested below).
    await userEvent.setup().click(screen.getByRole("button", { name: /Ask Novera “explain”/ }));
    expect(onAskNovera).toHaveBeenCalledWith("explain");
  });

  it("without Novera, Enter on a search that matched nothing opens the results page too", async () => {
    renderPalette("quarterly offsite");
    await userEvent.setup().type(screen.getByPlaceholderText(/Search apps/), "{Enter}");
    expect(mockNavigate).toHaveBeenCalledWith("/search?q=quarterly%20offsite");
    expect(onClose).toHaveBeenCalled();
  });

  it("whitespace only: no Ask Novera panel, Enter does nothing, the Novera button opens Novera unasked", async () => {
    const onAskNovera = vi.fn();
    const onOpenNovera = vi.fn();
    render(
      <MemoryRouter>
        <AskNoveraPalette onClose={onClose} initialQuery="   " onAskNovera={onAskNovera} onOpenNovera={onOpenNovera} />
      </MemoryRouter>,
    );
    const user = userEvent.setup();
    expect(screen.queryByRole("button", { name: /Ask Novera “/ })).not.toBeInTheDocument();
    await user.type(screen.getByPlaceholderText(/Search apps, or ask Novera/), "{Enter}");
    expect(mockNavigate).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Ask Novera" }));
    expect(onAskNovera).not.toHaveBeenCalled();
    expect(onOpenNovera).toHaveBeenCalled();
  });

  it("Enter opens the matched application, not Novera", async () => {
    const onAskNovera = renderWithNovera("leave");
    await userEvent.setup().type(screen.getByPlaceholderText(/Search apps, or ask Novera/), "{Enter}");
    expect(onAskNovera).not.toHaveBeenCalled();
    expect(mockNavigate).toHaveBeenCalledWith("/me");
  });

  it("a question that names an app: Enter opens the app, the Ask Novera panel asks the question", async () => {
    const onAskNovera = renderWithNovera("explain legal policy");
    const user = userEvent.setup();
    await user.type(screen.getByPlaceholderText(/Search apps, or ask Novera/), "{Enter}");
    expect(mockNavigate).toHaveBeenCalledWith("/legal");
    expect(onAskNovera).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: /Ask Novera “explain legal policy”/ }));
    expect(onAskNovera).toHaveBeenCalledWith("explain legal policy");
  });

  it("a question mark does not change Enter: it opens the Best Match app", async () => {
    const onAskNovera = renderWithNovera("leave policy for interns?");
    await userEvent.setup().type(screen.getByPlaceholderText(/Search apps, or ask Novera/), "{Enter}");
    expect(mockNavigate).toHaveBeenCalledWith("/me");
    expect(onAskNovera).not.toHaveBeenCalled();
  });

  it('"how to apply leave" shows its app (Me) in panel 1, above Ask Novera', () => {
    renderWithNovera("how to apply leave");
    expect(screen.getByRole("button", { name: "Open Me" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Ask Novera “how to apply leave”/ })).toBeInTheDocument();
  });

});

describe("AskNoveraPalette: Ask Novera button (in the search field)", () => {
  function renderWithButton(initialQuery: string) {
    const onAskNovera = vi.fn();
    const onOpenNovera = vi.fn();
    render(
      <MemoryRouter>
        <AskNoveraPalette
          onClose={onClose}
          initialQuery={initialQuery}
          onAskNovera={onAskNovera}
          onOpenNovera={onOpenNovera}
        />
      </MemoryRouter>,
    );
    return { onAskNovera, onOpenNovera };
  }

  it("asks Novera the typed text, even when an application matched", async () => {
    const { onAskNovera } = renderWithButton("leave");
    expect(screen.getByRole("button", { name: "Open Me" })).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Ask Novera" }));
    expect(onAskNovera).toHaveBeenCalledWith("leave");
    expect(onClose).toHaveBeenCalled();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it("with only a way to open Novera, opens it even when text is typed", async () => {
    const onOpenNovera = vi.fn();
    render(
      <MemoryRouter>
        <AskNoveraPalette onClose={onClose} initialQuery="leave" onOpenNovera={onOpenNovera} />
      </MemoryRouter>,
    );
    await userEvent.setup().click(screen.getByRole("button", { name: "Ask Novera" }));
    expect(onOpenNovera).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it("opens Novera's chat when nothing is typed", async () => {
    const { onAskNovera, onOpenNovera } = renderWithButton("");
    await userEvent.setup().click(screen.getByRole("button", { name: "Ask Novera" }));
    expect(onOpenNovera).toHaveBeenCalled();
    expect(onAskNovera).not.toHaveBeenCalled();
  });

  it("sits inside the search field", () => {
    renderWithButton("leave");
    const field = screen.getByRole("textbox", { name: "Search query" }).closest("form");
    expect(field).not.toBeNull();
    expect(within(field as HTMLElement).getByRole("button", { name: "Ask Novera" })).toBeInTheDocument();
  });

  it("comes before the search text", () => {
    renderWithButton("leave");
    const button = screen.getByRole("button", { name: "Ask Novera" });
    const input = screen.getByRole("textbox", { name: "Search query" });
    expect(button.compareDocumentPosition(input) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("is not shown when the palette has no way to reach Novera", () => {
    renderPalette("leave");
    expect(screen.queryByRole("button", { name: "Ask Novera" })).not.toBeInTheDocument();
  });
});

describe("suggestionsFor", () => {
  it("ends the suggestion rows with Show all results, then Ask Novera", () => {
    expect(suggestionsFor(null, []).map((r) => r.kind)).toEqual(["all", "novera"]);
  });
});

describe("TopBar: Ask Novera button and row", () => {
  it("is an icon button named Ask Novera, which its tooltip describes rather than renames", async () => {
    renderTopBar();
    const button = screen.getByRole("button", { name: "Ask Novera" });
    expect(button).not.toHaveTextContent("Novera");
    await userEvent.setup().hover(button);
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Ask Novera");
    // While the tooltip shows, the name stays "Ask Novera"; the tooltip is the description.
    expect(button).toHaveAccessibleName("Ask Novera");
    expect(button).toHaveAccessibleDescription(/Chat with Novera/);
  });

  it("the phone-only button that opens the full-screen search is named Search", () => {
    renderTopBar();
    expect(screen.getByRole("button", { name: "Search" })).toBeInTheDocument();
  });

  it("ends the suggestions with Ask Novera, below Show all results", async () => {
    renderTopBar();
    const user = userEvent.setup();
    await user.click(screen.getByPlaceholderText("Search apps"));
    await user.keyboard("legal");
    const options = within(screen.getByRole("listbox", { name: "Search suggestions" })).getAllByRole("option");
    expect(options.at(-2)).toHaveTextContent("Show all results for “legal”");
    expect(options.at(-1)).toHaveTextContent("Ask Novera “legal”");
  });

  it("hands the search's question to Novera in router state, never in the URL", async () => {
    renderTopBar();
    const user = userEvent.setup();
    await user.click(screen.getByPlaceholderText("Search apps"));
    await user.keyboard("legal");
    await user.click(screen.getByRole("option", { name: /Ask Novera “legal”/ }));
    expect(mockNavigate).toHaveBeenCalledWith("/novera", { state: { q: "legal" } });
    expect(mockNavigate).not.toHaveBeenCalledWith(expect.stringContaining("?q="));
  });

  it("on phones, the full-screen search reaches Novera too", async () => {
    renderTopBar();
    const user = userEvent.setup();
    // The phone-only button opens the full-screen search; its Novera button opens the chat.
    await user.click(screen.getByRole("button", { name: "Search" }));
    let palette = screen.getByRole("dialog", { name: "Ask Novera app search" });
    await user.click(within(palette).getByRole("button", { name: "Ask Novera" }));
    expect(mockNavigate).toHaveBeenLastCalledWith("/novera");

    // Its Ask Novera panel asks the typed text, in router state.
    await user.click(screen.getByRole("button", { name: "Search" }));
    palette = screen.getByRole("dialog", { name: "Ask Novera app search" });
    await user.type(within(palette).getByPlaceholderText(/Search apps/), "zzqx");
    await user.click(within(palette).getByRole("button", { name: /Ask Novera “zzqx”/ }));
    expect(mockNavigate).toHaveBeenLastCalledWith("/novera", { state: { q: "zzqx" } });
  });

  it("opens the Novera page directly when nothing is typed", async () => {
    renderTopBar();
    await userEvent.setup().click(screen.getByRole("button", { name: "Ask Novera" }));
    expect(mockNavigate).toHaveBeenCalledWith("/novera");
    expect(screen.queryByRole("dialog", { name: "Ask Novera app search" })).not.toBeInTheDocument();
  });

  it("asks Novera what is typed in the search bar, in router state", async () => {
    renderTopBar();
    const user = userEvent.setup();
    await user.click(screen.getByPlaceholderText("Search apps"));
    await user.keyboard("how do I apply leave");
    await user.click(screen.getByRole("button", { name: "Ask Novera" }));
    expect(mockNavigate).toHaveBeenCalledWith("/novera", { state: { q: "how do I apply leave" } });
    expect(mockNavigate).not.toHaveBeenCalledWith(expect.stringContaining("?q="));
    expect(screen.queryByRole("listbox", { name: "Search suggestions" })).not.toBeInTheDocument();
  });

  it("Enter with nothing matched opens the results page, not Novera", async () => {
    renderTopBar();
    const user = userEvent.setup();
    await user.click(screen.getByPlaceholderText("Search apps"));
    await user.keyboard("quarterly offsite{Enter}");
    expect(mockNavigate.mock.calls.at(-1)?.[0]).toBe("/search?q=quarterly%20offsite");
    expect(mockNavigate).not.toHaveBeenCalledWith("/novera", expect.anything());
  });

  it("↓ then ↑ wraps round to the Ask Novera row, and Enter asks it", async () => {
    renderTopBar();
    const user = userEvent.setup();
    await user.click(screen.getByPlaceholderText("Search apps"));
    await user.keyboard("legal{ArrowDown}{ArrowUp}");
    const field = screen.getByRole("combobox", { name: "Search apps" });
    const active = document.getElementById(field.getAttribute("aria-activedescendant") ?? "");
    expect(active).toHaveTextContent("Ask Novera “legal”");
    await user.keyboard("{Enter}");
    expect(mockNavigate).toHaveBeenCalledWith("/novera", { state: { q: "legal" } });
  });

  it("Esc with the Ask Novera row highlighted asks nothing, and empties the search", async () => {
    renderTopBar();
    const user = userEvent.setup();
    await user.click(screen.getByPlaceholderText("Search apps"));
    await user.keyboard("legal{ArrowUp}{Escape}");
    expect(mockNavigate).not.toHaveBeenCalled();
    expect(screen.queryByRole("listbox", { name: "Search suggestions" })).not.toBeInTheDocument();
    expect(screen.getByPlaceholderText("Search apps")).toHaveValue("");
  });

  it("hands a question over 2,000 characters over whole; Novera holds it in the composer, unsent", async () => {
    // The limit is enforced where every question goes, NoveraChatWindow's send();
    // a question from the search over it waits in the composer with its counter
    // (NoveraChatWindow.chat.test: "a question over the length limit waits…").
    renderTopBar();
    const user = userEvent.setup();
    const long = "x".repeat(2001);
    await user.click(screen.getByPlaceholderText("Search apps"));
    await user.paste(long);
    await user.click(screen.getByRole("button", { name: "Ask Novera" }));
    expect(mockNavigate).toHaveBeenCalledWith("/novera", { state: { q: long } });
  });

  it("sits inside the search pill, before the search text", () => {
    renderTopBar();
    const input = screen.getByRole("combobox", { name: "Search apps" });
    const pill = input.closest("form") as HTMLElement;
    const button = within(pill).getByRole("button", { name: "Ask Novera" });
    expect(button.compareDocumentPosition(input) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe("AskNoveraPalette panels: Best Match app, related results, Ask Novera", () => {
  function renderPanels(initialQuery: string) {
    const onAskNovera = vi.fn();
    render(
      <MemoryRouter>
        <AskNoveraPalette onClose={onClose} initialQuery={initialQuery} onAskNovera={onAskNovera} />
      </MemoryRouter>,
    );
    return onAskNovera;
  }

  it("panel 1 shows the app, then its screens as related results", () => {
    renderPanels("legal");
    expect(screen.getByText("Best Match")).toBeInTheDocument();
    const related = screen.getByRole("list", { name: "Related apps" });
    expect(screen.getByText("Related results")).toBeInTheDocument();
    const titles = within(related).getAllByRole("listitem").map((li) => li.textContent ?? "");
    expect(titles.length).toBeGreaterThan(0);
    // The Best Match app is not repeated in its own sub categories.
    const best = screen.getByRole("button", { name: /^Open / });
    expect(titles.some((t) => best.textContent && t.includes(best.textContent.replace(/^Open /, "")))).toBe(false);
  });

  it("panel 3 (Ask Novera) is the last panel of every search, also when an app matched", async () => {
    const onAskNovera = renderPanels("legal");
    // Shown under the results, but Enter still opens the app, so no "or press Enter".
    expect(screen.queryByText("or press Enter")).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: /Ask Novera “legal”/ }));
    expect(onAskNovera).toHaveBeenCalledWith("legal");
  });

  it("panel 3 (Novera) is offered for a question", async () => {
    const onAskNovera = renderPanels("explain legal policy");
    await userEvent.setup().click(screen.getByRole("button", { name: /Ask Novera “explain legal policy”/ }));
    expect(onAskNovera).toHaveBeenCalledWith("explain legal policy");
  });

  it("panel 3 (Novera) is offered when nothing matched", () => {
    renderPanels("quarterly offsite");
    expect(screen.getByRole("button", { name: /Ask Novera “quarterly offsite”/ })).toBeInTheDocument();
  });

  it("panels come in order: Best Match, related results, Ask Novera", () => {
    renderPanels("legal");
    const order = [
      screen.getByText("Best Match"),
      screen.getByText("Related results"),
      screen.getByRole("button", { name: /Ask Novera “legal”/ }),
    ];
    for (let i = 1; i < order.length; i++) {
      expect(order[i - 1].compareDocumentPosition(order[i]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
  });
});


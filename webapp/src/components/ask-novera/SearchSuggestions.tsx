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

import type { ComponentType, JSX, MouseEvent } from "react";
import { Box, Paper, Typography } from "@wso2/oxygen-ui";
// @mui/material is already a direct dependency (see WaffleOverlay).
import Popper, { type PopperProps } from "@mui/material/Popper";
import {
  BugIcon,
  FileTextIcon,
  GitPullRequestIcon,
  HistoryIcon,
  LayoutDashboardIcon,
  MessageSquareIcon,
  PinIcon,
  SearchIcon,
  SparklesIcon,
  TriangleAlertIcon,
} from "@wso2/oxygen-ui-icons-react";
import type { EmbeddedSearchResultKind } from "@/remotes/embeddedApp";
import AppChip from "./AppChip";
import AppIconBadge from "./AppIconBadge";
import { suggestionDomId, type Suggestion } from "./suggestionRows";

/** The dropdown is never narrower than this, even under a narrow search field. */
const MIN_WIDTH = 440;

/**
 * Popper modifiers: a small gap under the field, and the field's width (at
 * least MIN_WIDTH), set each time Popper updates. Popper updates on window
 * resize, so the dropdown keeps following the field while it is open.
 */
const MODIFIERS: NonNullable<PopperProps["modifiers"]> = [
  { name: "offset", options: { offset: [0, 6] } },
  {
    name: "sameWidth",
    enabled: true,
    phase: "beforeWrite",
    requires: ["computeStyles"],
    fn: ({ state }) => {
      state.styles.popper.width = `${Math.max(state.rects.reference.width, MIN_WIDTH)}px`;
    },
  },
];

/** Icon and name of each kind of result a loaded app's search hands back. */
const EMBEDDED_KINDS: Record<EmbeddedSearchResultKind, { icon: ComponentType<{ size?: number }>; name: string }> = {
  case: { icon: FileTextIcon, name: "Case" },
  incident: { icon: TriangleAlertIcon, name: "Incident" },
  change_request: { icon: GitPullRequestIcon, name: "Change request" },
  problem: { icon: BugIcon, name: "Problem" },
  conversation: { icon: MessageSquareIcon, name: "Conversation" },
  pinned: { icon: PinIcon, name: "Pinned" },
  recent: { icon: HistoryIcon, name: "Recent" },
  page: { icon: LayoutDashboardIcon, name: "Page" },
};

interface Props {
  /** The top-bar search field it hangs from. */
  anchorEl: HTMLElement | null;
  open: boolean;
  query: string;
  suggestions: readonly Suggestion[];
  /** The row ↑/↓ has highlighted, or -1. */
  activeIndex: number;
  /** The listbox id; the search field points at it with aria-controls. */
  listId: string;
  onHover: (index: number) => void;
  onPick: (suggestion: Suggestion) => void;
  /** Heading for the results of the app loaded inside One WSO2 ("In CSM"); none when it is not searched. */
  embeddedLabel?: string;
  /** True while that app's search is still running. */
  embeddedLoading?: boolean;
}

/**
 * Search suggestions as you type: a dropdown under the top-bar search, over the
 * page, which stays where it is (no full-screen takeover). The Best Match app
 * first, then its related screens, then "Show all results", which opens the
 * results page (as Enter does when no row is highlighted), and last "Ask
 * Novera" when Novera is on.
 *
 * Focus never leaves the search field: rows are picked with the mouse (their
 * mousedown is cancelled so the field keeps focus) or with ↑/↓ and Enter in the
 * field, which this component only reflects through `activeIndex`.
 */
export default function SearchSuggestions({
  anchorEl,
  open,
  query,
  suggestions,
  activeIndex,
  listId,
  onHover,
  onPick,
  embeddedLabel,
  embeddedLoading = false,
}: Props): JSX.Element {
  const embedded = suggestions.filter((s) => s.kind === "embedded");
  const best = suggestions.find((s) => s.kind === "best");
  const screens = suggestions.filter((s) => s.kind === "screen");
  const rowProps = (s: Suggestion) => {
    const index = suggestions.indexOf(s);
    return {
      id: suggestionDomId(listId, index),
      role: "option" as const,
      "aria-selected": index === activeIndex,
      onMouseDown: (e: MouseEvent) => e.preventDefault(),
      onMouseEnter: () => onHover(index),
      onClick: () => onPick(s),
    };
  };
  const rowSx = (index: number) => ({
    display: "flex",
    alignItems: "center",
    gap: 1.5,
    px: 2,
    py: 1,
    cursor: "pointer",
    bgcolor: index === activeIndex ? "action.hover" : "transparent",
  });
  // A section heading inside the listbox: an li, as a list needs, with
  // role="presentation" so screen readers don't count it as an option.
  const overline = (label: string) => (
    <Typography
      variant="overline"
      component="li"
      role="presentation"
      sx={{ px: 2, pt: 1.25, pb: 0.25, color: "text.secondary", fontWeight: 600, letterSpacing: 0.5, lineHeight: 2 }}
    >
      {label}
    </Typography>
  );

  return (
    <Popper
      open={open}
      anchorEl={anchorEl}
      placement="bottom-start"
      // Above the page and the top bar, below dialogs.
      sx={{ zIndex: (t) => t.zIndex.modal - 1 }}
      modifiers={MODIFIERS}
    >
      <Paper
        elevation={8}
        sx={{ borderRadius: "12px", overflow: "hidden", border: 1, borderColor: "divider", py: 0.5 }}
      >
        <Box component="ul" id={listId} role="listbox" aria-label="Search suggestions" sx={{ listStyle: "none", m: 0, p: 0 }}>
          {/* First, when the search is inside an app loaded here: that app's own results. */}
          {embeddedLabel ? overline(embeddedLabel) : null}
          {embedded.map((s) => {
            if (!s.embedded) return null;
            const meta = EMBEDDED_KINDS[s.embedded.kind];
            return (
              <Box component="li" key={s.id} {...rowProps(s)} sx={rowSx(suggestions.indexOf(s))}>
                <Box sx={{ display: "grid", placeItems: "center", width: 32, flexShrink: 0, color: "primary.main" }}>
                  <meta.icon size={16} />
                </Box>
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Typography noWrap sx={{ fontSize: 13.5, fontWeight: 500 }}>
                    {s.embedded.label}
                  </Typography>
                  {s.embedded.sublabel ? (
                    <Typography noWrap sx={{ fontSize: 12, color: "text.secondary" }}>
                      {s.embedded.sublabel}
                    </Typography>
                  ) : null}
                </Box>
                <Typography sx={{ fontSize: 12, color: "text.secondary", flexShrink: 0 }}>{meta.name}</Typography>
              </Box>
            );
          })}
          {embeddedLabel && embedded.length === 0 ? (
            <Box component="li" role="presentation" sx={{ px: 2, py: 1.25, color: "text.secondary", fontSize: 13.5 }}>
              {embeddedLoading ? "Searching…" : <>Nothing found for &ldquo;{query.trim()}&rdquo;</>}
            </Box>
          ) : null}
          {embeddedLabel ? overline("Everything else") : null}
          {best?.entry ? (
            <>
              {overline("Best Match")}
              <Box component="li" {...rowProps(best)} sx={rowSx(suggestions.indexOf(best))}>
                {best.entry.appKey ? (
                  <AppIconBadge appKey={best.entry.appKey} icon={best.entry.icon} size={32} />
                ) : (
                  <Box sx={{ display: "grid", placeItems: "center", width: 32, height: 32, color: "text.primary" }}>
                    <best.entry.icon size={18} />
                  </Box>
                )}
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                    <Typography sx={{ fontWeight: 600, fontSize: 14 }}>{best.entry.title}</Typography>
                    {best.entry.appKey ? <AppChip dense /> : null}
                  </Box>
                  {best.entry.hint ? (
                    <Typography noWrap sx={{ fontSize: 12, color: "text.secondary" }}>
                      {best.entry.hint}
                    </Typography>
                  ) : null}
                </Box>
              </Box>
            </>
          ) : (
            <Box component="li" role="presentation" sx={{ px: 2, py: 1.5, color: "text.secondary", fontSize: 13.5 }}>
              No apps found matching &ldquo;{query.trim()}&rdquo;
            </Box>
          )}

          {screens.length > 0 ? overline("Related results") : null}
          {screens.map((s) =>
            s.entry ? (
              <Box component="li" key={s.id} {...rowProps(s)} sx={rowSx(suggestions.indexOf(s))}>
                <Box sx={{ display: "grid", placeItems: "center", width: 32, flexShrink: 0, color: "primary.main" }}>
                  <s.entry.icon size={16} />
                </Box>
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Typography noWrap sx={{ fontSize: 13.5, fontWeight: 500 }}>
                    {s.entry.title}
                  </Typography>
                  {s.entry.hint ? (
                    <Typography noWrap sx={{ fontSize: 12, color: "text.secondary" }}>
                      {s.entry.hint}
                    </Typography>
                  ) : null}
                </Box>
              </Box>
            ) : null,
          )}

          {suggestions
            .filter((s) => s.kind === "all")
            .map((s) => (
              <Box
                component="li"
                key={s.id}
                {...rowProps(s)}
                sx={{ ...rowSx(suggestions.indexOf(s)), mt: 0.5, borderTop: 1, borderColor: "divider", py: 1.25 }}
              >
                <Box sx={{ display: "grid", placeItems: "center", width: 32, flexShrink: 0, color: "text.secondary" }}>
                  <SearchIcon size={16} />
                </Box>
                <Typography sx={{ fontSize: 13.5, fontWeight: 600, color: "primary.main" }}>
                  Show all results for &ldquo;{query.trim()}&rdquo;
                </Typography>
              </Box>
            ))}
          {/* Last: ask Novera the text (only while Novera is on). */}
          {suggestions
            .filter((s) => s.kind === "novera")
            .map((s) => (
              <Box
                component="li"
                key={s.id}
                {...rowProps(s)}
                sx={{ ...rowSx(suggestions.indexOf(s)), borderTop: 1, borderColor: "divider", py: 1.25 }}
              >
                <Box
                  sx={{
                    display: "grid",
                    placeItems: "center",
                    width: 32,
                    height: 32,
                    flexShrink: 0,
                    borderRadius: "10px",
                    bgcolor: "primary.main",
                    color: "primary.contrastText",
                  }}
                >
                  <SparklesIcon size={16} />
                </Box>
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Typography noWrap sx={{ fontSize: 13.5, fontWeight: 600 }}>
                    Ask Novera &ldquo;{query.trim()}&rdquo;
                  </Typography>
                  <Typography noWrap sx={{ fontSize: 12, color: "text.secondary" }}>
                    Chat with Novera, Choreo Labs&rsquo; assistant
                  </Typography>
                </Box>
              </Box>
            ))}
        </Box>
      </Paper>
    </Popper>
  );
}

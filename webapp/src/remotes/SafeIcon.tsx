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
import { Component, type ComponentType, type ReactNode } from "react";
import { CircleIcon } from "@wso2/oxygen-ui-icons-react";
import type { EmbeddedIcon } from "./embeddedApp";

/** Draws its child, or a plain circle if drawing it throws. */
class IconBoundary extends Component<{ size?: number | string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.warn("An icon handed over by a loaded app could not be drawn; a plain one is shown instead.", error);
  }

  render() {
    return this.state.failed ? <CircleIcon size={this.props.size} aria-hidden="true" /> : this.props.children;
  }
}

const wrapped = new WeakMap<object, ComponentType<{ size?: number | string }>>();

/**
 * An icon a loaded app handed over, drawn so that if it throws only the icon is
 * replaced (by a plain circle). The rail and the account menu draw these
 * outside any page error boundary, so a broken icon would otherwise take the
 * whole shell down. The same wrapper is returned for the same icon, so React
 * keeps treating it as one component across renders.
 *
 * @param icon - The app's icon component.
 * @returns A component taking `size`, safe to draw anywhere in the shell.
 */
export function safeIcon(icon: EmbeddedIcon): ComponentType<{ size?: number | string }> {
  const cached = wrapped.get(icon as object);
  if (cached) return cached;
  const Icon = icon;
  const Safe = ({ size }: { size?: number | string }) => (
    <IconBoundary size={size}>
      <Icon size={size} />
    </IconBoundary>
  );
  wrapped.set(icon as object, Safe);
  return Safe;
}

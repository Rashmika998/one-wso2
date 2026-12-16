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
import { render } from "@testing-library/react";
import { safeIcon } from "./SafeIcon";

describe("safeIcon", () => {
  it("draws the app's icon", () => {
    const Icon = ({ size }: { size?: number | string }) => <svg data-testid="icon" width={size} />;
    const { getByTestId } = render(<>{(() => { const Safe = safeIcon(Icon); return <Safe size={18} />; })()}</>);
    expect(getByTestId("icon")).toHaveAttribute("width", "18");
  });

  it("draws a plain icon instead of one that throws, without breaking what is around it", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const Broken = () => {
      throw new Error("broken icon");
    };
    const Safe = safeIcon(Broken);
    const { container, getByText } = render(
      <div>
        <span>still here</span>
        <Safe size={18} />
      </div>,
    );
    expect(getByText("still here")).toBeInTheDocument();
    expect(container.querySelector("svg")).not.toBeNull();
    warn.mockRestore();
    error.mockRestore();
  });

  it("gives the same wrapper for the same icon, so React keeps it as one component", () => {
    const Icon = () => null;
    expect(safeIcon(Icon)).toBe(safeIcon(Icon));
  });
});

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
import RemoteBoundary from "./RemoteBoundary";

function Broken(): never {
  throw new Error("boom");
}

describe("RemoteBoundary", () => {
  it("shows the fallback and tells the caller once when the remote throws", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const onError = vi.fn();
    render(
      <RemoteBoundary fallback={() => <p>Could not be loaded</p>} onError={onError}>
        <Broken />
      </RemoteBoundary>,
    );
    expect(screen.getByText("Could not be loaded")).toBeInTheDocument();
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0][0]).toBeInstanceOf(Error);
  });

  it("does not call it while the remote renders", () => {
    const onError = vi.fn();
    render(
      <RemoteBoundary fallback={() => <p>fallback</p>} onError={onError}>
        <p>fine</p>
      </RemoteBoundary>,
    );
    expect(screen.getByText("fine")).toBeInTheDocument();
    expect(onError).not.toHaveBeenCalled();
  });
});

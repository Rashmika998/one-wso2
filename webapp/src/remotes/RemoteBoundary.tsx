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

import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  /**
   * Shown in place of the remote when it fails to load or throws. The error is
   * for deciding what to show, not for showing: its message can name another
   * deployment's files and addresses.
   */
  fallback: (error: Error) => ReactNode;
  /** Called once when the remote throws, so what it handed over can be taken back. */
  onError?: (error: Error) => void;
  children: ReactNode;
}

/**
 * Keeps a broken remote from taking the rest of the app down with it: a
 * remote is another team's deployment, and it can be unreachable or throw
 * while everything hosted here is fine.
 */
export default class RemoteBoundary extends Component<Props, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: unknown) {
    return { error: error instanceof Error ? error : new Error(String(error)) };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // The fallback shows no detail, so this is where the reason is kept.
    console.error("A remote application failed to load or render", error, info.componentStack);
    this.props.onError?.(error);
  }

  render() {
    return this.state.error ? this.props.fallback(this.state.error) : this.props.children;
  }
}

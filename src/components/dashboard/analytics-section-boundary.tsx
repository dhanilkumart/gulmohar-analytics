"use client";

import { Component, type ReactNode } from "react";

interface Props {
  sectionName: string;
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class AnalyticsSectionBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 text-sm text-destructive">
          Failed to load {this.props.sectionName}. Other dashboard sections remain available.
        </div>
      );
    }
    return this.props.children;
  }
}

"use client";

import Link from "next/link";
import { Component, type ErrorInfo, type ReactNode } from "react";
import type { Dictionary } from "@/lib/i18n";
import { buttonCls } from "./ui/button";

interface Props {
  children: ReactNode;
  labels: Pick<Dictionary["shell"], "errorTitle" | "errorBody" | "errorRetry" | "errorHome">;
}

interface State {
  hasError: boolean;
}

/**
 * Section-level error boundary: a rendering failure in one screen shows a
 * calm recovery panel instead of blanking the whole shell. Route-level
 * failures still render app/error.tsx.
 */
export default class AppErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("AppErrorBoundary caught an error", error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    const { labels } = this.props;
    return (
      <section
        role="alert"
        className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-4 py-12 text-center"
      >
        <h1 className="text-xl font-bold">{labels.errorTitle}</h1>
        <p className="leading-7 text-muted-foreground">{labels.errorBody}</p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            className={buttonCls({ variant: "primary", size: "sm" })}
            onClick={() => this.setState({ hasError: false })}
          >
            {labels.errorRetry}
          </button>
          <Link href="/" className={buttonCls({ variant: "secondary", size: "sm" })}>
            {labels.errorHome}
          </Link>
        </div>
      </section>
    );
  }
}

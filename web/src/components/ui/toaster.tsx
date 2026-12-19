"use client";

import type { CSSProperties } from "react";
import { Toaster as SonnerToaster } from "sonner";
import { useTheme } from "../theme-provider";

/** App-wide sonner toaster styled with the Talab tokens. */
export function Toaster({ dir }: { dir: "rtl" | "ltr" }) {
  const { theme } = useTheme();
  return (
    <SonnerToaster
      dir={dir}
      theme={theme}
      position="bottom-center"
      offset={24}
      mobileOffset={{ bottom: 96 }}
      toastOptions={{
        style: {
          borderRadius: "1rem",
          border: "1px solid var(--border)",
          background: "var(--card)",
          color: "var(--foreground)",
          fontFamily: "inherit",
          boxShadow: "var(--lift)",
        },
        classNames: {
          actionButton:
            "!rounded-full !bg-accent !text-accent-foreground !font-semibold min-h-9",
          cancelButton: "!rounded-full !bg-muted !text-muted-foreground",
          description: "!text-muted-foreground",
        },
      }}
      style={
        {
          "--normal-bg": "var(--card)",
          "--normal-text": "var(--foreground)",
          "--normal-border": "var(--border)",
          "--success-bg": "var(--card)",
          "--success-text": "var(--success)",
          "--success-border": "var(--status-delivered-border)",
          "--error-bg": "var(--card)",
          "--error-text": "var(--danger)",
          "--error-border": "var(--status-cancelled-border)",
        } as CSSProperties
      }
    />
  );
}

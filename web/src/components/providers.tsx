"use client";

import type { ReactNode } from "react";
import type { Dictionary, Locale } from "@/lib/i18n";
import { CommandPalette, CommandPaletteProvider } from "./command-palette";
import { ThemeProvider } from "./theme-provider";
import { Toaster } from "./ui/toaster";

/** Client-side app providers mounted once in the root layout. */
export default function AppProviders({
  children,
  dir,
  locale,
  shell,
  nav,
}: {
  children: ReactNode;
  dir: "rtl" | "ltr";
  locale: Locale;
  shell: Dictionary["shell"];
  nav: Dictionary["nav"];
}) {
  return (
    <ThemeProvider>
      <CommandPaletteProvider>
        {children}
        <CommandPalette labels={shell} nav={nav} locale={locale} />
        <Toaster dir={dir} />
      </CommandPaletteProvider>
    </ThemeProvider>
  );
}

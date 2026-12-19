"use client";

import { useRouter } from "next/navigation";
import type { Locale } from "@/lib/i18n";
import { persistLocaleCookie } from "@/lib/preferences";

/**
 * AR/EN switcher: persists the choice in a cookie (so server components
 * render the matching lang/dir/strings) and refreshes the route.
 * One label per intent — the other language's name, in that language.
 */
export default function LanguageToggle({
  locale,
  ariaLabel,
  className,
}: {
  locale: Locale;
  ariaLabel: string;
  className?: string;
}) {
  const router = useRouter();
  const next: Locale = locale === "ar" ? "en" : "ar";

  function toggle() {
    persistLocaleCookie(next);
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={ariaLabel}
      title={ariaLabel}
      className={`inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border bg-card px-3.5 text-sm font-bold text-foreground transition-colors duration-150 hover:border-accent hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none ${className ?? ""}`}
    >
      <span lang={next === "en" ? "en" : "ar"} translate="no">
        {next === "en" ? "EN" : "عربي"}
      </span>
    </button>
  );
}

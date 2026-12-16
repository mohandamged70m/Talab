"use client";

import { useRouter } from "next/navigation";
import type { Locale } from "@/lib/i18n";

// Literal copy of LOCALE_COOKIE from lib/i18n: value-importing that module
// here would pull its server-only next/headers import into the client bundle.
const LOCALE_COOKIE = "talab-locale";

/**
 * AR/EN switcher: persists the choice in a cookie (so server components
 * render the matching lang/dir/strings) and refreshes the route.
 * One label per intent — the other language's name, in that language.
 */
export default function LanguageToggle({
  locale,
  ariaLabel,
}: {
  locale: Locale;
  ariaLabel: string;
}) {
  const router = useRouter();
  const next: Locale = locale === "ar" ? "en" : "ar";

  function toggle() {
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={ariaLabel}
      className="inline-flex min-h-11 items-center rounded-full border border-border px-3 text-sm font-bold transition-colors duration-150 hover:border-accent hover:text-accent motion-reduce:transition-none"
    >
      <span lang={next === "en" ? "en" : "ar"} translate="no">
        {next === "en" ? "EN" : "عربي"}
      </span>
    </button>
  );
}

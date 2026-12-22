"use client";

import Link from "next/link";
import { Suspense } from "react";
import { usePathname } from "next/navigation";
import { Plus } from "lucide-react";
import type { Dictionary } from "@/lib/i18n";
import {
  CustomersIcon,
  DraftIcon,
  OrdersIcon,
  SummaryIcon,
} from "./icons";
import { buttonCls } from "./ui/button";
import { usePendingDraftsCount } from "./use-pending-drafts";

type BottomNavLabels = Dictionary["bottomNav"];

const TABSFor = (t: BottomNavLabels) => [
  { href: "/orders", label: t.orders, Icon: OrdersIcon },
  { href: "/inbox", label: t.drafts, Icon: DraftIcon },
  { href: "/customers", label: t.customers, Icon: CustomersIcon },
  { href: "/summary", label: t.today, Icon: SummaryIcon },
];

/**
 * Phone shell (below lg): a floating 4-tab dock plus a dedicated capture
 * pill floating above it. Capture is intentionally not a tab — it is the
 * one primary action always in reach of the thumb.
 */
export default function BottomNav({
  t,
  mainNavAria,
  captureLabel,
}: {
  t: BottomNavLabels;
  mainNavAria: string;
  captureLabel: string;
}) {
  return (
    <Suspense fallback={<DockLinks t={t} mainNavAria={mainNavAria} captureLabel={captureLabel} pathname={null} />}>
      <DockInner t={t} mainNavAria={mainNavAria} captureLabel={captureLabel} />
    </Suspense>
  );
}

function DockInner({
  t,
  mainNavAria,
  captureLabel,
}: {
  t: BottomNavLabels;
  mainNavAria: string;
  captureLabel: string;
}) {
  return (
    <DockLinks
      t={t}
      mainNavAria={mainNavAria}
      captureLabel={captureLabel}
      pathname={usePathname()}
    />
  );
}

function DockLinks({
  t,
  mainNavAria,
  captureLabel,
  pathname,
}: {
  t: BottomNavLabels;
  mainNavAria: string;
  captureLabel: string;
  pathname: string | null;
}) {
  const capturing =
    pathname === "/capture" ||
    pathname?.startsWith("/capture/") ||
    pathname === "/share-target" ||
    Boolean(pathname?.startsWith("/inbox/") && pathname.endsWith("/review"));
  const pendingDrafts = usePendingDraftsCount(pathname);
  return (
    <>
      {!capturing && (
        <Link
          href="/capture"
          data-print-hide
          aria-label={captureLabel}
          className={buttonCls(
            { variant: "primary", size: "lg" },
            "fixed end-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 px-4.5 font-bold shadow-lift focus-visible:ring-offset-2 focus-visible:ring-offset-background lg:hidden",
          )}
        >
          <Plus className="size-5 shrink-0" strokeWidth={2.4} aria-hidden="true" />
          <span>{captureLabel}</span>
        </Link>
      )}
      <nav
        aria-label={mainNavAria}
        data-print-hide
        className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 lg:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-4 gap-1 rounded-full border border-border bg-card p-1.5 shadow-lift">
          {TABSFor(t).map(({ href, label, Icon }) => {
            const active = pathname === href || pathname?.startsWith(`${href}/`);
            const badge = href === "/inbox" ? pendingDrafts : 0;
            return (
              <Link
                key={href}
                href={href}
                aria-label={badge > 0 ? `${label} (${badge})` : label}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-full px-1 py-1 text-[10px] font-semibold transition duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none motion-reduce:active:scale-100 min-[400px]:text-[11px] ${
                  active
                    ? "bg-accent text-accent-foreground shadow-lift"
                    : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                }`}
              >
                <span className="relative">
                  <Icon className="size-5 shrink-0" />
                  {badge > 0 && (
                    <span
                      aria-hidden="true"
                      className="absolute -top-1.5 -end-3 grid min-w-4 place-items-center rounded-full bg-warn px-1 text-[10px] font-bold leading-4 tabular-nums text-background"
                    >
                      {badge > 99 ? "99+" : badge}
                    </span>
                  )}
                </span>
                <span className="max-w-full truncate leading-none max-[359px]:hidden">{label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}

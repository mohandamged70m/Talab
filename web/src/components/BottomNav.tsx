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
  return (
    <>
      {!capturing && (
        <Link
          href="/capture"
          data-print-hide
          aria-label={captureLabel}
          className="fixed end-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 inline-flex min-h-13 items-center gap-2 rounded-full bg-accent px-4.5 font-bold text-accent-foreground shadow-lift transition-all duration-150 hover:bg-accent-hover active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:transition-none motion-reduce:active:scale-100 lg:hidden"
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
            return (
              <Link
                key={href}
                href={href}
                aria-label={label}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-full px-1 py-1 text-[10px] font-semibold transition-all duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none motion-reduce:active:scale-100 min-[400px]:text-[11px] ${
                  active
                    ? "bg-accent text-accent-foreground shadow-lift"
                    : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                }`}
              >
                <Icon className="size-5 shrink-0" />
                <span className="max-w-full truncate leading-none max-[359px]:hidden">{label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}

"use client";

import Link from "next/link";
import { Suspense } from "react";
import { usePathname } from "next/navigation";
import type { Dictionary } from "@/lib/i18n";
import {
  CaptureIcon,
  CustomersIcon,
  DraftIcon,
  OrdersIcon,
  SummaryIcon,
} from "./icons";

type BottomNavLabels = Dictionary["bottomNav"];

/**
 * Floating dock for the phone-only owner (hidden on lg+, where the
 * sidebar takes over): a pill that floats above the content edge
 * instead of a full-width bar, with safe-area clearance.
 */
const LINKSFor = (t: BottomNavLabels) => [
  { href: "/capture", label: t.capture, Icon: CaptureIcon },
  { href: "/orders", label: t.orders, Icon: OrdersIcon },
  { href: "/inbox", label: t.drafts, Icon: DraftIcon },
  { href: "/customers", label: t.customers, Icon: CustomersIcon },
  { href: "/summary", label: t.today, Icon: SummaryIcon },
];

export default function BottomNav({
  t,
  mainNavAria,
}: {
  t: BottomNavLabels;
  mainNavAria: string;
}) {
  return (
    <Suspense fallback={<DockLinks t={t} mainNavAria={mainNavAria} pathname={null} />}>
      <DockInner t={t} mainNavAria={mainNavAria} />
    </Suspense>
  );
}

function DockInner({
  t,
  mainNavAria,
}: {
  t: BottomNavLabels;
  mainNavAria: string;
}) {
  return <DockLinks t={t} mainNavAria={mainNavAria} pathname={usePathname()} />;
}

function DockLinks({
  t,
  mainNavAria,
  pathname,
}: {
  t: BottomNavLabels;
  mainNavAria: string;
  pathname: string | null;
}) {
  return (
    <nav
      aria-label={mainNavAria}
      className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 lg:hidden"
    >
      <div className="mx-auto grid max-w-md grid-cols-5 gap-1 rounded-full border border-border bg-card p-1.5 shadow-lift">
        {LINKSFor(t).map(({ href, label, Icon }) => {
          const active =
            pathname === href || pathname?.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              aria-label={label}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-full px-1 py-1 text-[10px] font-semibold transition-all duration-150 active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100 min-[400px]:text-[11px] ${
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
  );
}

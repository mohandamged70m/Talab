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

/** Thumb-reach navigation for the phone-only owner (hidden on md+). */
export default function BottomNav({
  t,
  mainNavAria,
}: {
  locale: string;
  t: BottomNavLabels;
  mainNavAria: string;
}) {
  return (
    <Suspense fallback={null}>
      <BottomNavInner t={t} mainNavAria={mainNavAria} />
    </Suspense>
  );
}

function BottomNavInner({
  t,
  mainNavAria,
}: {
  t: BottomNavLabels;
  mainNavAria: string;
}) {
  const pathname = usePathname();
  const LINKS = [
    { href: "/capture", label: t.capture, Icon: CaptureIcon },
    { href: "/orders", label: t.orders, Icon: OrdersIcon },
    { href: "/inbox", label: t.drafts, Icon: DraftIcon },
    { href: "/customers", label: t.customers, Icon: CustomersIcon },
    { href: "/summary", label: t.today, Icon: SummaryIcon },
  ];
  return (
    <nav
      aria-label={mainNavAria}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <div className="mx-auto grid max-w-lg grid-cols-5">
        {LINKS.map(({ href, label, Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-xs font-semibold transition-colors duration-150 motion-reduce:transition-none ${
                active ? "text-accent" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <span
                aria-hidden="true"
                className={`grid place-items-center rounded-full px-4 py-0.5 transition-colors duration-150 motion-reduce:transition-none ${
                  active ? "bg-muted" : ""
                }`}
              >
                <Icon className="size-6" />
              </span>
              <span className="max-w-full truncate">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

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

/**
 * Desktop sidebar navigation (lg+): the ChatGPT-shell pattern — a "new
 * capture" primary action on top, then section links with icons. Hidden
 * below lg, where the floating dock (BottomNav) takes over.
 */
export default function SidebarNav({
  t,
  mainNavAria,
}: {
  t: Dictionary["nav"];
  mainNavAria: string;
}) {
  return (
    <Suspense fallback={<SidebarLinks t={t} mainNavAria={mainNavAria} pathname={null} />}>
      <SidebarNavInner t={t} mainNavAria={mainNavAria} />
    </Suspense>
  );
}

function SidebarNavInner({
  t,
  mainNavAria,
}: {
  t: Dictionary["nav"];
  mainNavAria: string;
}) {
  return <SidebarLinks t={t} mainNavAria={mainNavAria} pathname={usePathname()} />;
}

function SidebarLinks({
  t,
  mainNavAria,
  pathname,
}: {
  t: Dictionary["nav"];
  mainNavAria: string;
  pathname: string | null;
}) {
  const isActive = (href: string) =>
    pathname === href || pathname?.startsWith(`${href}/`);
  const sections = [
    { href: "/orders", label: t.orders, Icon: OrdersIcon },
    { href: "/inbox", label: t.drafts, Icon: DraftIcon },
    { href: "/customers", label: t.customers, Icon: CustomersIcon },
    { href: "/summary", label: t.summary, Icon: SummaryIcon },
  ];
  const captureActive = isActive("/capture");
  return (
    <nav aria-label={mainNavAria} className="flex flex-col gap-1 px-3">
      {/* "New chat" equivalent: capturing an order is the primary job. */}
      <Link
        href="/capture"
        aria-current={captureActive ? "page" : undefined}
        className="mb-3 inline-flex min-h-12 items-center gap-2 rounded-full bg-accent px-4 font-bold text-accent-foreground shadow-lift transition-all duration-150 hover:bg-accent-hover active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100"
      >
        <CaptureIcon className="size-5 shrink-0" />
        <span className="truncate">{t.capture}</span>
      </Link>
      {sections.map(({ href, label, Icon }) => {
        const active = isActive(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`inline-flex min-h-11 items-center gap-2.5 rounded-full px-3 font-medium transition-colors duration-150 motion-reduce:transition-none ${
              active
                ? "bg-card font-bold text-accent shadow-lift"
                : "text-muted-foreground hover:bg-card/70 hover:text-foreground"
            }`}
          >
            <Icon className="size-5 shrink-0" />
            <span className="truncate">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

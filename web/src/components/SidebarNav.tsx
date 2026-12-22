"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ChevronsLeft, House, Package, Settings } from "lucide-react";
import type { Dictionary } from "@/lib/i18n";
import { SIDEBAR_STORAGE_KEY } from "@/lib/preferences";
import { buttonCls } from "./ui/button";
import { usePendingDraftsCount } from "./use-pending-drafts";
import {
  CaptureIcon,
  CustomersIcon,
  DraftIcon,
  OrdersIcon,
  SummaryIcon,
  WhatsAppIcon,
} from "./icons";

/**
 * Desktop sidebar navigation (lg+), collapsible to an icon rail. Collapse
 * state lives in localStorage + data-sidebar on <html> (applied pre-paint
 * by the root layout script), so labels hide via CSS without a flash.
 */
export default function SidebarNav({
  t,
  shell,
  mainNavAria,
  whatsappLabel,
}: {
  t: Dictionary["nav"];
  shell: Pick<Dictionary["shell"], "home" | "collapseSidebar" | "expandSidebar">;
  mainNavAria: string;
  whatsappLabel: string;
}) {
  return (
    <Suspense fallback={<SidebarLinks t={t} shell={shell} mainNavAria={mainNavAria} whatsappLabel={whatsappLabel} pathname={null} collapsed={false} onToggle={() => {}} />}>
      <SidebarNavInner t={t} shell={shell} mainNavAria={mainNavAria} whatsappLabel={whatsappLabel} />
    </Suspense>
  );
}

function SidebarNavInner({
  t,
  shell,
  mainNavAria,
  whatsappLabel,
}: {
  t: Dictionary["nav"];
  shell: Pick<Dictionary["shell"], "home" | "collapseSidebar" | "expandSidebar">;
  mainNavAria: string;
  whatsappLabel: string;
}) {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    const initial = document.documentElement.dataset.sidebar === "collapsed";
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCollapsed(initial);
  }, []);

  function toggle() {
    setCollapsed((prev) => {
      const next = !prev;
      const root = document.documentElement;
      if (next) root.dataset.sidebar = "collapsed";
      else delete root.dataset.sidebar;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? "collapsed" : "expanded");
      } catch {
        // Storage blocked: state still applies for this session.
      }
      return next;
    });
  }

  return (
    <SidebarLinks
      t={t}
      shell={shell}
      mainNavAria={mainNavAria}
      whatsappLabel={whatsappLabel}
      pathname={usePathname()}
      collapsed={collapsed}
      onToggle={toggle}
    />
  );
}

function SidebarLinks({
  t,
  shell,
  mainNavAria,
  whatsappLabel,
  pathname,
  collapsed,
  onToggle,
}: {
  t: Dictionary["nav"];
  shell: Pick<Dictionary["shell"], "home" | "collapseSidebar" | "expandSidebar">;
  mainNavAria: string;
  whatsappLabel: string;
  pathname: string | null;
  collapsed: boolean;
  onToggle: () => void;
}) {
  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname?.startsWith(`${href}/`);
  const pendingDrafts = usePendingDraftsCount(pathname);

  const sections = [
    { href: "/", label: shell.home, Icon: House },
    { href: "/orders", label: t.orders, Icon: OrdersIcon },
    { href: "/inbox", label: t.drafts, Icon: DraftIcon },
    { href: "/customers", label: t.customers, Icon: CustomersIcon },
    { href: "/products", label: t.products, Icon: Package },
    { href: "/settings", label: t.settings, Icon: Settings },
    { href: "/summary", label: t.summary, Icon: SummaryIcon },
    { href: "/whatsapp", label: whatsappLabel, Icon: WhatsAppIcon },
  ];

  return (
    <nav aria-label={mainNavAria} className="flex min-h-0 flex-1 flex-col gap-1 px-3 pb-3">
      {/* Capturing an order is the primary job: always the first, boldest action. */}
      <Link
        href="/capture"
        data-sidebar-capture
        aria-label={t.capture}
        aria-current={isActive("/capture") ? "page" : undefined}
        title={collapsed ? t.capture : undefined}
        className={buttonCls(
          { variant: "primary", size: "md" },
          "mb-3 justify-start rounded-2xl px-4 font-bold shadow-lift",
        )}
      >
        <CaptureIcon className="size-5 shrink-0" />
        <span data-sidebar-hide className="truncate">
          {t.capture}
        </span>
      </Link>

      <div className="flex flex-col gap-1">
        {sections.map(({ href, label, Icon }) => {
          const active = isActive(href);
          return (
            <Link
              key={href}
              href={href}
              data-sidebar-link
              aria-label={collapsed ? label : undefined}
              title={collapsed ? label : undefined}
              aria-current={active ? "page" : undefined}
              className={`inline-flex min-h-11 items-center gap-2.5 rounded-full px-3.5 font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none ${
                active
                  ? "bg-card font-bold text-accent shadow-lift"
                  : "text-muted-foreground hover:bg-card/70 hover:text-foreground"
              }`}
            >
              <Icon className="size-5 shrink-0" />
              <span data-sidebar-hide className="truncate">
                {label}
              </span>
              {href === "/inbox" && pendingDrafts > 0 && (
                <span
                  data-sidebar-hide
                  className="ms-auto rounded-full bg-warn px-2 py-0.5 text-xs font-bold tabular-nums text-background"
                >
                  {pendingDrafts > 99 ? "99+" : pendingDrafts}
                </span>
              )}
            </Link>
          );
        })}
      </div>

      <div className="mt-auto border-t border-border pt-2">
        <button
          type="button"
          onClick={onToggle}
          data-sidebar-link
          aria-expanded={!collapsed}
          aria-label={collapsed ? shell.expandSidebar : shell.collapseSidebar}
          title={collapsed ? shell.expandSidebar : shell.collapseSidebar}
          className="inline-flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-full px-3.5 font-medium text-muted-foreground transition-colors duration-150 hover:bg-card hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
        >
          <ChevronsLeft
            className={`size-5 shrink-0 transition-transform duration-200 motion-reduce:transition-none ${
              collapsed ? "rotate-180" : "rtl:rotate-180"
            }`}
            aria-hidden="true"
          />
          <span data-sidebar-hide className="truncate">
            {shell.collapseSidebar}
          </span>
        </button>
      </div>
    </nav>
  );
}

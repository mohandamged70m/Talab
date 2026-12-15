"use client";

import Link from "next/link";
import { Suspense } from "react";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/capture", label: "التقاط", icon: "＋" },
  { href: "/orders", label: "الطلبات", icon: "☰" },
  { href: "/inbox", label: "المسودات", icon: "✎" },
  { href: "/customers", label: "العملاء", icon: "◉" },
  { href: "/summary", label: "اليوم", icon: "◔" },
];

/** Thumb-reach navigation for the phone-only owner (hidden on md+). */
export default function BottomNav() {
  return (
    <Suspense fallback={null}>
      <BottomNavInner />
    </Suspense>
  );
}

function BottomNavInner() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="التنقل الرئيسي"
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur dark:bg-neutral-900/95 md:hidden"
    >
      <div className="grid grid-cols-5">
        {LINKS.map(({ href, label, icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex flex-col items-center gap-0.5 py-2 text-xs font-semibold ${
                active ? "text-teal-700" : "text-neutral-500"
              }`}
            >
              <span aria-hidden className="text-lg leading-none">
                {icon}
              </span>
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

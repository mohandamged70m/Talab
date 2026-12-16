import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Shared empty state: dashed surface, icon in a muted disc, message,
 * and one clear next action. Used by Orders / Inbox / Customers /
 * Summary so "nothing here yet" always teaches the same way out.
 */
export default function EmptyState({
  icon,
  text,
  href,
  cta,
}: {
  icon?: ReactNode;
  text: string;
  href?: string;
  cta?: string;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-card px-6 py-10 text-center">
      {icon}
      <p className="max-w-sm leading-7 text-muted-foreground">{text}</p>
      {href && cta && (
        <Link
          href={href}
          className="inline-flex min-h-11 items-center rounded-full bg-accent px-6 font-semibold text-accent-foreground transition-colors duration-150 hover:bg-accent-hover motion-reduce:transition-none"
        >
          {cta}
        </Link>
      )}
    </div>
  );
}

export function EmptyIcon({ children }: { children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className="grid size-12 place-items-center rounded-full bg-muted text-accent"
    >
      {children}
    </span>
  );
}

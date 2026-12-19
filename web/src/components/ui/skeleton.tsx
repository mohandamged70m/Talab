import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/** Token-coloured skeleton block; always aria-hidden (pair with a status text). */
export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn("animate-pulse rounded-lg bg-muted motion-reduce:animate-none", className)}
      {...props}
    />
  );
}

import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "danger"
  | "danger-outline"
  | "whatsapp";

export type ButtonSize = "sm" | "md" | "lg" | "cta" | "icon" | "icon-sm";

const VARIANT: Record<ButtonVariant, string> = {
  primary:
    "bg-accent text-accent-foreground shadow-sm hover:bg-accent-hover active:bg-accent-hover",
  secondary:
    "border border-border bg-card text-foreground hover:border-input hover:bg-muted",
  outline: "border-2 border-accent bg-transparent text-accent hover:bg-muted",
  ghost: "bg-transparent text-foreground hover:bg-muted",
  danger: "bg-danger text-danger-foreground hover:bg-danger-hover",
  "danger-outline":
    "border-2 border-danger bg-transparent text-danger hover:bg-danger-soft",
  whatsapp: "bg-success text-success-foreground hover:bg-success-hover",
};

const SIZE: Record<ButtonSize, string> = {
  sm: "min-h-11 gap-1.5 px-4 text-sm",
  md: "min-h-12 gap-2 px-5 text-[15px]",
  lg: "min-h-13 gap-2 px-6 text-base",
  cta: "min-h-12 gap-2 px-6 py-2 text-base",
  icon: "size-11 shrink-0 p-0",
  "icon-sm": "size-11 shrink-0 p-0 sm:size-10",
};

export const buttonBaseCls =
  "inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-full font-semibold transition-[background-color,border-color,color,transform,box-shadow] duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none motion-reduce:active:scale-100";

/** Shared button classes for places that cannot render <Button> (links, etc.). */
export function buttonCls(
  { variant = "primary", size = "md" }: { variant?: ButtonVariant; size?: ButtonSize } = {},
  className?: string,
): string {
  return cn(buttonBaseCls, VARIANT[variant], SIZE[size], className);
}

/**
 * Link-shaped CTAs (Next <Link> cannot render <button>). They are just the
 * button system with fixed variant/size, so every action keeps one shape
 * language no matter whether it is a button or an anchor.
 */
export const primaryCtaCls = buttonCls({ variant: "primary", size: "cta" });
export const secondaryCtaCls = buttonCls({ variant: "outline", size: "cta" });
export const whatsappCtaCls = buttonCls({ variant: "whatsapp", size: "sm" });

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export function Button({
  className,
  variant = "primary",
  size = "md",
  type = "button",
  ...props
}: ButtonProps) {
  return <button type={type} className={buttonCls({ variant, size }, className)} {...props} />;
}

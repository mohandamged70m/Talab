"use client";

import { Command } from "cmdk";
import {
  BarChart3,
  Check,
  ClipboardList,
  FileText,
  House,
  Languages,
  Monitor,
  Moon,
  Plus,
  Search,
  Sun,
  Users,
} from "lucide-react";
import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { Dictionary, Locale } from "@/lib/i18n";
import { isThemePreference, persistLocaleCookie } from "@/lib/preferences";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";
import { useTheme } from "./theme-provider";

interface CommandPaletteContextValue {
  open: boolean;
  setOpen: (open: boolean) => void;
}

const CommandPaletteContext = createContext<CommandPaletteContextValue | null>(null);

export function CommandPaletteProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((prev) => !prev);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const value = useMemo(() => ({ open, setOpen }), [open]);
  return <CommandPaletteContext.Provider value={value}>{children}</CommandPaletteContext.Provider>;
}

export function useCommandPalette(): CommandPaletteContextValue {
  const context = useContext(CommandPaletteContext);
  if (!context) throw new Error("useCommandPalette must be used inside CommandPaletteProvider");
  return context;
}

const noopSubscribe = () => () => {};
function getShortcutLabel() {
  if (typeof navigator === "undefined") return "Ctrl K";
  return /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘K" : "Ctrl K";
}

/** Top-bar / mobile-bar trigger; opens the palette without stealing focus semantics. */
export function CommandPaletteTrigger({
  labels,
  variant = "bar",
}: {
  labels: Pick<Dictionary["shell"], "searchTrigger" | "openCommand">;
  variant?: "bar" | "icon";
}) {
  const { setOpen } = useCommandPalette();
  const shortcut = useSyncExternalStore(noopSubscribe, getShortcutLabel, () => "Ctrl K");

  if (variant === "icon") {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={labels.openCommand}
        title={labels.openCommand}
        className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors duration-150 hover:border-accent hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
      >
        <Search className="size-5" aria-hidden="true" />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      className="inline-flex min-h-11 w-full max-w-md cursor-pointer items-center gap-2.5 rounded-full border border-border bg-card px-4 text-sm text-muted-foreground transition-colors duration-150 hover:border-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
    >
      <Search className="size-4 shrink-0" aria-hidden="true" />
      <span className="truncate">{labels.searchTrigger}</span>
      <kbd
        dir="ltr"
        className="ms-auto hidden shrink-0 rounded-md border border-border bg-muted px-2 py-0.5 font-sans text-[11px] font-semibold text-muted-foreground sm:inline"
      >
        {shortcut}
      </kbd>
    </button>
  );
}

/** Global Ctrl/Cmd+K palette: navigation, theme and language actions. */
export function CommandPalette({
  labels,
  nav,
  locale,
}: {
  labels: Dictionary["shell"];
  nav: Dictionary["nav"];
  locale: Locale;
}) {
  const { open, setOpen } = useCommandPalette();
  const { theme, setTheme } = useTheme();
  const router = useRouter();

  const go = useCallback(
    (href: string) => {
      setOpen(false);
      router.push(href);
    },
    [router, setOpen],
  );

  function switchLanguage() {
    persistLocaleCookie(locale === "ar" ? "en" : "ar");
    setOpen(false);
    router.refresh();
  }

  const navItems = [
    { href: "/", label: labels.home, Icon: House },
    { href: "/capture", label: nav.capture, Icon: Plus },
    { href: "/orders", label: nav.orders, Icon: ClipboardList },
    { href: "/inbox", label: nav.drafts, Icon: FileText },
    { href: "/customers", label: nav.customers, Icon: Users },
    { href: "/summary", label: nav.summary, Icon: BarChart3 },
  ];

  const themeItems = [
    { value: "light", label: labels.themeLight, Icon: Sun },
    { value: "dark", label: labels.themeDark, Icon: Moon },
    { value: "system", label: labels.themeSystem, Icon: Monitor },
  ] as const;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        showClose={false}
        closeLabel={labels.close}
        className="top-[10vh] max-w-xl translate-y-0 overflow-hidden p-0"
      >
        <DialogTitle className="sr-only">{labels.commandTitle}</DialogTitle>
        <DialogDescription className="sr-only">{labels.commandDescription}</DialogDescription>
        <Command label={labels.commandTitle} loop className="flex flex-col">
          <div className="flex items-center gap-2.5 border-b border-border px-4">
            <Search className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <Command.Input
              autoFocus
              placeholder={labels.commandPlaceholder}
              className="h-14 w-full bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground"
            />
            <kbd
              dir="ltr"
              className="shrink-0 rounded-md border border-border bg-muted px-2 py-0.5 font-sans text-[11px] font-semibold text-muted-foreground"
            >
              ESC
            </kbd>
          </div>
          <Command.List className="max-h-[min(60vh,24rem)] overflow-y-auto p-2">
            <Command.Empty className="py-8 text-center text-sm text-muted-foreground">
              {labels.commandEmpty}
            </Command.Empty>
            <Command.Group heading={labels.commandGroupNav}>
              {navItems.map(({ href, label, Icon }) => (
                <Command.Item key={href} value={`${label} ${href}`} onSelect={() => go(href)}>
                  <Icon className="size-4.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span>{label}</span>
                </Command.Item>
              ))}
            </Command.Group>
            <Command.Separator className="my-1.5 h-px bg-border" />
            <Command.Group heading={labels.commandGroupTheme}>
              {themeItems.map(({ value, label, Icon }) => (
                <Command.Item
                  key={value}
                  value={`${label} ${value}`}
                  onSelect={() => {
                    if (isThemePreference(value)) setTheme(value);
                    setOpen(false);
                  }}
                >
                  <Icon className="size-4.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span>{label}</span>
                  {theme === value && (
                    <Check className="ms-auto size-4 shrink-0 text-accent" aria-hidden="true" />
                  )}
                </Command.Item>
              ))}
            </Command.Group>
            <Command.Separator className="my-1.5 h-px bg-border" />
            <Command.Group heading={labels.commandGroupActions}>
              <Command.Item value={`${labels.switchLanguage} language`} onSelect={switchLanguage}>
                <Languages className="size-4.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span>{labels.switchLanguage}</span>
              </Command.Item>
            </Command.Group>
          </Command.List>
          <div className="flex items-center gap-4 border-t border-border px-4 py-2.5 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <kbd dir="ltr" className="rounded border border-border bg-muted px-1.5 py-0.5 font-sans">
                ↑↓
              </kbd>
              {labels.navHint}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <kbd dir="ltr" className="rounded border border-border bg-muted px-1.5 py-0.5 font-sans">
                ↵
              </kbd>
              {labels.selectHint}
            </span>
            <span className="ms-auto hidden items-center gap-1.5 sm:inline-flex">
              <kbd dir="ltr" className="rounded border border-border bg-muted px-1.5 py-0.5 font-sans">
                Esc
              </kbd>
              {labels.closeHint}
            </span>
          </div>
        </Command>
      </DialogContent>
    </Dialog>
  );
}

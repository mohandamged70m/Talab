import Link from "next/link";
import type { Seller } from "@/lib/data/types";
import type { TemplateKey } from "@/lib/notifier";
import type { WhatsAppConnectionState } from "@/lib/whatsapp";
import { dirOf, type Dictionary, type Locale } from "@/lib/i18n";
import { intlLocale } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ForwardIcon, WhatsAppIcon } from "./icons";
import MessageTemplatesForm from "./MessageTemplatesForm";
import LanguageToggle from "./LanguageToggle";
import ThemeToggle from "./theme-toggle";

function Card({
  id,
  title,
  className,
  children,
}: {
  id: string;
  title: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className={cn("flex flex-col rounded-2xl border border-border bg-card", className)}
    >
      <div className="flex min-h-14 items-center px-4 pt-1 sm:px-5">
        <h2 id={id} className="text-lg font-bold">
          {title}
        </h2>
      </div>
      <div className="flex flex-1 flex-col px-4 pb-4 sm:px-5 sm:pb-5">{children}</div>
    </section>
  );
}

/**
 * The Owner's settings hub: who the business is, the WhatsApp connection,
 * device preferences, editable message templates, and a way into the
 * privacy page. Every block is a real setting or a link to its page.
 */
export function SettingsView({
  seller,
  templates,
  whatsappState,
  locale,
  t,
}: {
  seller: Pick<Seller, "name" | "created_at" | "currency">;
  templates: Record<TemplateKey, string>;
  whatsappState: WhatsAppConnectionState;
  locale: Locale;
  t: Dictionary;
}) {
  const memberSince = new Intl.DateTimeFormat(intlLocale(locale), {
    month: "long",
    year: "numeric",
    timeZone: "Africa/Cairo",
  }).format(new Date(seller.created_at));

  const whatsapp = {
    connected: {
      label: t.whatsapp.statusConnected,
      hint: t.whatsapp.inboxHint,
      dot: "bg-success",
    },
    qr_pending: {
      label: t.whatsapp.statusQrPending,
      hint: t.whatsapp.hintQrPending,
      dot: "bg-warn",
    },
    stale: {
      label: t.whatsapp.statusStale,
      hint: t.whatsapp.hintStale,
      dot: "bg-warn",
    },
    logged_out: {
      label: t.whatsapp.statusLoggedOut,
      hint: t.whatsapp.hintLoggedOut,
      dot: "bg-danger",
    },
    not_linked: {
      label: t.whatsapp.statusNotLinked,
      hint: t.settings.whatsappHint,
      dot: "bg-muted-foreground",
    },
    disconnected: {
      label: t.whatsapp.statusDisconnected,
      hint: t.settings.whatsappHint,
      dot: "bg-muted-foreground",
    },
  }[whatsappState];

  const secondaryLinkCls =
    "inline-flex min-h-11 items-center gap-1 rounded-full border border-border bg-card px-4 text-sm font-semibold text-foreground transition-colors duration-150 hover:border-accent hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none";

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 sm:p-6">
      <div>
        <h1 className="text-[28px] font-bold sm:text-3xl">{t.settings.title}</h1>
        <p className="mt-1 text-muted-foreground">{t.settings.subtitle}</p>
      </div>

      {/* Business identity: read-only facts, no input that has no backend. */}
      <section
        aria-labelledby="profile-heading"
        className="flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-card p-4 sm:p-5"
      >
        <span
          aria-hidden="true"
          className="grid size-12 shrink-0 place-items-center rounded-full bg-accent-soft text-xl font-bold text-accent"
        >
          {seller.name.charAt(0)}
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="profile-heading" className="text-xs font-semibold text-muted-foreground">
            {t.settings.profileLabel}
          </h2>
          <p className="truncate text-xl font-bold">{seller.name}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {t.settings.memberSince} {memberSince}
            <span aria-hidden="true"> · </span>
            <span className="font-semibold tabular-nums">{seller.currency}</span>
          </p>
        </div>
      </section>

      <div className="grid gap-6 md:grid-cols-12">
        <Card id="whatsapp-heading" title={t.settings.whatsappTitle} className="md:col-span-5">
          <div className="flex flex-1 flex-col">
            <div className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="grid size-11 shrink-0 place-items-center rounded-full bg-accent-soft text-accent"
              >
                <WhatsAppIcon className="size-5" />
              </span>
              <div className="min-w-0">
                <p className="flex items-center gap-2 font-semibold">
                  <span aria-hidden="true" className={cn("size-2.5 shrink-0 rounded-full", whatsapp.dot)} />
                  {whatsapp.label}
                </p>
                <p className="mt-0.5 text-sm text-muted-foreground">{whatsapp.hint}</p>
              </div>
            </div>
            <Link href="/whatsapp" className={cn(secondaryLinkCls, "mt-auto self-start pt-4")}>
              {t.settings.whatsappManage}
              <ForwardIcon className="size-4" />
            </Link>
          </div>
        </Card>

        <Card id="preferences-heading" title={t.settings.preferencesTitle} className="md:col-span-7">
          <ul className="flex flex-col divide-y divide-border">
            <li className="flex min-h-14 items-center gap-3 py-3 first:pt-0">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{t.settings.languageLabel}</p>
                <p className="text-sm text-muted-foreground">{t.settings.languageHint}</p>
              </div>
              <LanguageToggle locale={locale} ariaLabel={t.nav.languageToggleAria} />
            </li>
            <li className="flex min-h-14 items-center gap-3 py-3 last:pb-0">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{t.settings.themeLabel}</p>
                <p className="text-sm text-muted-foreground">{t.settings.themeHint}</p>
              </div>
              <ThemeToggle labels={t.shell} dir={dirOf(locale)} />
            </li>
          </ul>
        </Card>
      </div>

      <Card id="templates-heading" title={t.settings.templatesTitle}>
        <MessageTemplatesForm templates={templates} locale={locale} t={t.settings} />
      </Card>

      <Card id="privacy-heading" title={t.settings.privacyTitle}>
        <div className="flex flex-wrap items-center gap-3">
          <p className="min-w-0 flex-1 text-sm text-muted-foreground">{t.settings.privacyHint}</p>
          <Link href="/privacy" className={secondaryLinkCls}>
            {t.settings.privacyLink}
            <ForwardIcon className="size-4" />
          </Link>
        </div>
      </Card>
    </main>
  );
}

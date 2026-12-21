import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ConfigNotice, requireSellerPage } from "@/lib/page-guard";
import { getSellerById } from "@/lib/data/queries";
import { parseMessageTemplates } from "@/lib/notifier";
import PageSkeleton from "@/components/PageSkeleton";
import MessageTemplatesForm from "@/components/MessageTemplatesForm";
import { getDictionary, getLocale } from "@/lib/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const t = getDictionary(await getLocale());
  return { title: t.settings.title };
}

async function SettingsPageInner() {
  const locale = await getLocale();
  const session = await requireSellerPage();
  const t = getDictionary(locale);
  if (!session.ok) return <ConfigNotice error={session.error} />;

  const seller = await getSellerById(session.sellerId);
  if (!seller) return <ConfigNotice error="no_seller" />;

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6 sm:p-6">
      <div>
        <h1 className="text-[28px] font-bold sm:text-3xl">{t.settings.title}</h1>
        <p className="mt-1 text-muted-foreground">{t.settings.subtitle}</p>
      </div>
      <section
        aria-labelledby="templates-heading"
        className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4"
      >
        <h2 id="templates-heading" className="text-lg font-bold">
          {t.settings.templatesTitle}
        </h2>
        <MessageTemplatesForm
          templates={parseMessageTemplates(seller.message_templates)}
          locale={locale}
          t={t.settings}
        />
        <Link
          href="/privacy"
          className="self-start text-sm font-semibold text-accent underline-offset-4 hover:underline"
        >
          {t.settings.privacyLink}
        </Link>
      </section>
    </main>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<PageSkeleton variant="form" />}>
      <SettingsPageInner />
    </Suspense>
  );
}

import { Suspense } from "react";
import type { Metadata } from "next";
import { ConfigNotice, requireSellerPage } from "@/lib/page-guard";
import { getSellerById, getWhatsAppConnection } from "@/lib/data/queries";
import { whatsappConnectionState } from "@/lib/whatsapp";
import { parseMessageTemplates } from "@/lib/notifier";
import PageSkeleton from "@/components/PageSkeleton";
import { SettingsView } from "@/components/settings-view";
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

  const [seller, whatsapp] = await Promise.all([
    getSellerById(session.sellerId),
    getWhatsAppConnection(session.sellerId),
  ]);
  if (!seller) return <ConfigNotice error="no_seller" />;

  return (
    <SettingsView
      seller={seller}
      templates={parseMessageTemplates(seller.message_templates)}
      whatsappState={whatsappConnectionState(whatsapp)}
      locale={locale}
      t={t}
    />
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <SettingsPageInner />
    </Suspense>
  );
}

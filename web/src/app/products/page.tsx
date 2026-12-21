import { Suspense } from "react";
import type { Metadata } from "next";
import { ConfigNotice, requireSellerPage } from "@/lib/page-guard";
import { listProducts } from "@/lib/data/queries";
import PageSkeleton from "@/components/PageSkeleton";
import ProductCatalog from "@/components/ProductCatalog";
import { getDictionary, getLocale } from "@/lib/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const t = getDictionary(await getLocale());
  return { title: t.products.title };
}

async function ProductsPageInner() {
  const locale = await getLocale();
  const session = await requireSellerPage();
  const t = getDictionary(locale);
  if (!session.ok) return <ConfigNotice error={session.error} />;

  const products = await listProducts(session.sellerId);

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6 sm:p-6">
      <div>
        <h1 className="text-[28px] font-bold sm:text-3xl">{t.products.title}</h1>
        <p className="mt-1 text-muted-foreground">{t.products.subtitle}</p>
      </div>
      <ProductCatalog products={products} locale={locale} t={t.products} />
    </main>
  );
}

export default function ProductsPage() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <ProductsPageInner />
    </Suspense>
  );
}

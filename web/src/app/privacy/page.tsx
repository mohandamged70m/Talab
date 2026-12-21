import type { Metadata } from "next";
import Link from "next/link";
import { getDictionary, getLocale } from "@/lib/i18n";
import { accentLinkCls } from "@/components/ui";

export async function generateMetadata(): Promise<Metadata> {
  const t = getDictionary(await getLocale());
  return { title: t.privacy.title };
}

/** Public privacy notice (Arabic-first, EN toggle follows the locale cookie). */
export default async function PrivacyPage() {
  const locale = await getLocale();
  const p = getDictionary(locale).privacy;
  const sections: Array<[string, string]> = [
    [p.dataHeading, p.dataBody],
    [p.aiHeading, p.aiBody],
    [p.retentionHeading, p.retentionBody],
    [p.rightsHeading, p.rightsBody],
    [p.contactHeading, p.contactBody],
  ];

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-6 sm:p-6">
      <div>
        <h1 className="text-[28px] font-bold sm:text-3xl">{p.title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{p.updated}</p>
      </div>
      <p className="leading-7 text-muted-foreground">{p.intro}</p>
      {sections.map(([heading, body]) => (
        <section key={heading}>
          <h2 className="text-lg font-bold">{heading}</h2>
          <p className="mt-1 leading-7 text-muted-foreground">{body}</p>
        </section>
      ))}
      <p className="rounded-2xl border border-border bg-card p-4 text-sm">{p.lawNote}</p>
      <Link href="/" className={accentLinkCls}>
        {p.backHome}
      </Link>
    </main>
  );
}

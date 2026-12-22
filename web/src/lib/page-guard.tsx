import Link from "next/link";
import { getSessionSeller } from "./session";
import { getDictionary, getLocale } from "./i18n";
import { accentLinkCls } from "@/components/ui";
import { primaryCtaCls } from "@/components/ui/button";

/** Owner-facing blocked-state notice with the next action, never a dead end. */
export async function ConfigNotice({ error }: { error: string }) {
  const t = getDictionary(await getLocale()).guard;
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 px-4 py-8 text-center sm:p-8">
      <h1 className="max-w-md text-2xl font-bold">{t.messages[error] ?? error}</h1>
      {error === "unauthorized" && (
        <>
          <Link href="/sign-in" className={primaryCtaCls}>
            {t.signIn}
          </Link>
          <Link href="/sign-up" className={accentLinkCls}>
            {t.signUpPrompt}
          </Link>
        </>
      )}
      {error === "no_seller" && (
        <Link href="/setup" className={primaryCtaCls}>
          {t.createBusiness}
        </Link>
      )}
    </main>
  );
}

export async function requireSellerPage() {
  const session = await getSessionSeller();
  return session;
}

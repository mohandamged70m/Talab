import Link from "next/link";
import { getSessionBusiness } from "./session";
import { getDictionary, getLocale } from "./i18n";

/** Owner-facing blocked-state notice with the next action, never a dead end. */
export async function ConfigNotice({ error }: { error: string }) {
  const t = getDictionary(await getLocale()).guard;
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 px-4 py-8 text-center sm:p-8">
      <p className="max-w-md text-lg">{t.messages[error] ?? error}</p>
      {error === "unauthorized" && (
        <>
          <Link
            href="/sign-in"
            className="inline-flex min-h-12 items-center justify-center rounded-full bg-accent px-8 text-lg font-semibold text-accent-foreground transition-colors duration-150 hover:bg-accent-hover motion-reduce:transition-none"
          >
            {t.signIn}
          </Link>
          <Link
            href="/sign-up"
            className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-4"
          >
            {t.signUpPrompt}
          </Link>
        </>
      )}
      {error === "no_business" && (
        <Link
          href="/setup"
          className="inline-flex min-h-12 items-center justify-center rounded-full bg-accent px-8 text-lg font-semibold text-accent-foreground transition-colors duration-150 hover:bg-accent-hover motion-reduce:transition-none"
        >
          {t.createBusiness}
        </Link>
      )}
    </main>
  );
}

export async function requireBusinessPage() {
  const session = await getSessionBusiness();
  return session;
}

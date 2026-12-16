import { Suspense } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";
import SetupForm from "@/components/SetupForm";
import { getSessionBusiness } from "@/lib/session";
import { isSupabaseConfigured } from "@/lib/supabase";
import PageSkeleton from "@/components/PageSkeleton";
import { getDictionary, getLocale } from "@/lib/i18n";

/**
 * First-run onboarding: a signed-in user with no Business lands here from
 * every guarded page (was a dead-end notice with no creation UI anywhere).
 */
async function SetupPageInner() {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const clerkConfigured = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
  if (!clerkConfigured || !isSupabaseConfigured()) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
        <h1 className="text-2xl font-bold">{t.setup.notActivatedTitle}</h1>
        <p className="max-w-md text-lg text-muted-foreground">{t.setup.notActivatedBody}</p>
      </main>
    );
  }

  const session = await getSessionBusiness();
  if (session.ok) redirect("/capture");
  if (session.error === "unauthorized") {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-6 p-8 text-center">
        <h1 className="text-2xl font-bold">{t.setup.signInFirstTitle}</h1>
        <p className="max-w-md text-lg text-muted-foreground">{t.setup.signInFirstBody}</p>
        <Link
          href="/sign-in"
          className="inline-flex min-h-12 items-center rounded-full bg-accent px-8 py-3 text-lg font-semibold text-accent-foreground transition-colors duration-150 hover:bg-accent-hover motion-reduce:transition-none"
        >
          {t.setup.signIn}
        </Link>
        <Link
          href="/sign-up"
          className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-4"
        >
          {t.setup.signUpPrompt}
        </Link>
      </main>
    );
  }

  return (
    <main className="flex flex-1 flex-col items-center gap-6 px-4 py-8 sm:p-8\">
      <div className="text-center">
        <h1 className="text-[28px] font-bold sm:text-3xl">{t.setup.welcomeTitle}</h1>
        <p className="mt-2 max-w-md text-lg text-muted-foreground">{t.setup.welcomeBody}</p>
      </div>
      <SetupForm locale={locale} t={t} />
    </main>
  );
}

export default function SetupPage() {
  return (
    <Suspense fallback={<PageSkeleton variant="form" />}>
      <SetupPageInner />
    </Suspense>
  );
}

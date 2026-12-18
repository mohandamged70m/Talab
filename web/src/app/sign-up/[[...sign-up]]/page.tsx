import { ClerkFailed, ClerkLoaded, ClerkLoading, SignUp } from "@clerk/nextjs";
import { Suspense } from "react";
import type { Metadata } from "next";
import { getDictionary, getLocale } from "@/lib/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const t = getDictionary(await getLocale());
  return { title: t.auth.signUpTitle };
}

export default async function SignUpPage() {
  const locale = await getLocale();
  const t = getDictionary(locale);
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-3 px-4 py-8 text-center sm:p-8">
        <h1 className="text-2xl font-bold">{t.auth.signUpTitle}</h1>
        <p className="max-w-md">
          {t.auth.signUpNotConfiguredPre} <code dir="ltr">web/.env.example</code>.
        </p>
      </main>
    );
  }
  const skeleton = (
    <div aria-busy="true" className="flex w-full max-w-sm flex-col items-center gap-4">
      <p className="sr-only" role="status">
        {t.loading}
      </p>
      <div
        aria-hidden="true"
        className="h-64 w-full animate-pulse rounded-2xl bg-muted motion-reduce:animate-none"
      />
    </div>
  );
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-8 sm:p-8">
      <Suspense fallback={skeleton}>
        <ClerkLoading>{skeleton}</ClerkLoading>
        <ClerkFailed>
          <p role="alert" className="max-w-sm text-center">
            {t.auth.loadFailed}
          </p>
        </ClerkFailed>
        <ClerkLoaded>
          <SignUp />
        </ClerkLoaded>
      </Suspense>
    </main>
  );
}

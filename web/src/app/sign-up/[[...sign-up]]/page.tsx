import { SignUp } from "@clerk/nextjs";
import { Suspense } from "react";
import { getDictionary, getLocale } from "@/lib/i18n";

export default async function SignUpPage() {
  const t = getDictionary(await getLocale());
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    return (
      <main className="flex flex-1 items-center justify-center px-4 py-8 sm:p-8">
        <p className="max-w-md text-center">
          {t.auth.signUpNotConfiguredPre} <code dir="ltr">web/.env.example</code>.
        </p>
      </main>
    );
  }
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-8 sm:p-8">
      <Suspense
        fallback={
          <div aria-busy="true" className="flex w-full max-w-sm flex-col items-center gap-4">
            <p className="sr-only" role="status">
              {t.loading}
            </p>
            <div aria-hidden="true" className="h-64 w-full animate-pulse rounded-2xl bg-muted motion-reduce:animate-none" />
          </div>
        }
      >
        <SignUp />
      </Suspense>
    </main>
  );
}

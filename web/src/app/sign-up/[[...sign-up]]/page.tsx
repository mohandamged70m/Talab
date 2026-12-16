import { SignUp } from "@clerk/nextjs";
import { Suspense } from "react";
import { getDictionary, getLocale } from "@/lib/i18n";

export default async function SignUpPage() {
  const t = getDictionary(await getLocale());
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    return (
      <main className="flex flex-1 items-center justify-center px-4 py-8 sm:p-8\">
        <p className="max-w-md text-center">
          {t.auth.signUpNotConfiguredPre} <code dir="ltr">web/.env.example</code>.
        </p>
      </main>
    );
  }
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-8 sm:p-8\">
      <Suspense>
        <SignUp />
      </Suspense>
    </main>
  );
}

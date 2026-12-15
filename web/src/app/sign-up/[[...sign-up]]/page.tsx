import { SignUp } from "@clerk/nextjs";
import { Suspense } from "react";

export default function SignUpPage() {
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    return (
      <main className="flex flex-1 items-center justify-center p-8">
        <p className="max-w-md text-center">
          إنشاء الحساب غير مُفعّل بعد — لم يتم ضبط مفاتيح Clerk في البيئة الحالية.
          راجع <code dir="ltr">web/.env.example</code>.
        </p>
      </main>
    );
  }
  return (
    <main className="flex flex-1 items-center justify-center p-8">
      <Suspense>
        <SignUp />
      </Suspense>
    </main>
  );
}

import { Suspense } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";
import SetupForm from "@/components/SetupForm";
import { getSessionBusiness } from "@/lib/session";
import { isSupabaseConfigured } from "@/lib/supabase";

/**
 * First-run onboarding: a signed-in user with no Business lands here from
 * every guarded page (was a dead-end notice with no creation UI anywhere).
 */
async function SetupPageInner() {
  const clerkConfigured = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
  if (!clerkConfigured || !isSupabaseConfigured()) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
        <p className="max-w-md text-lg">
          التطبيق غير مُفعّل بعد على هذا الخادم. جرّب مرة أخرى لاحقاً أو تواصل مع الدعم.
        </p>
      </main>
    );
  }

  const session = await getSessionBusiness();
  if (session.ok) redirect("/capture");
  if (session.error === "unauthorized") {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-6 p-8 text-center">
        <p className="max-w-md text-lg">سجّل الدخول أولاً لإنشاء نشاطك التجاري.</p>
        <Link
          href="/sign-in"
          className="rounded-full bg-teal-700 px-8 py-4 text-xl font-semibold text-white"
        >
          تسجيل الدخول
        </Link>
        <Link href="/sign-up" className="font-semibold text-teal-700 underline">
          ليس لديك حساب؟ أنشئ حساباً جديداً
        </Link>
      </main>
    );
  }

  return (
    <main className="flex flex-1 flex-col items-center gap-6 p-8">
      <div className="text-center">
        <h1 className="text-3xl font-bold">أهلاً بك في طلب</h1>
        <p className="mt-2 max-w-md text-lg opacity-80">
          خطوة واحدة فقط: أنشئ نشاطك التجاري وابدأ في تحويل رسائل واتساب إلى طلبات منظمة.
        </p>
      </div>
      <SetupForm />
    </main>
  );
}

export default function SetupPage() {
  return (
    <Suspense>
      <SetupPageInner />
    </Suspense>
  );
}

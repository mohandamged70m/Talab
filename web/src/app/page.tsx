import Link from "next/link";
import { Suspense } from "react";
import { isSupabaseConfigured } from "@/lib/supabase";
import { getSessionBusiness } from "@/lib/session";

export default function Home() {
  return (
    <Suspense
      fallback={
        <main className="flex flex-1 flex-col items-center justify-center gap-8 p-8">
          <h1 className="text-4xl font-bold">طلب</h1>
        </main>
      }
    >
      <HomeInner />
    </Suspense>
  );
}

async function HomeInner() {
  const clerkConfigured = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
  const supabaseConfigured = isSupabaseConfigured();
  // Signed-in state decides the primary CTA: capture (ready), setup (new
  // user), or sign-in — never send a signed-out visitor into a dead end.
  const session =
    clerkConfigured && supabaseConfigured ? await getSessionBusiness() : null;
  const needsSetup = session != null && !session.ok && session.error === "no_business";
  const signedOut = session == null || (session.ok === false && session.error === "unauthorized");

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-8 p-8">
      <div className="text-center">
        <h1 className="text-4xl font-bold">طلب</h1>
        <p className="mt-3 max-w-md text-lg">
          حوّل طلبات واتساب وإنستجرام إلى طلبات منظمة في ثواني، بالذكاء الاصطناعي
          الذي يفهم العربية المصرية.
        </p>
      </div>

      {needsSetup ? (
        <nav className="flex flex-col items-center gap-3">
          <Link
            href="/setup"
            className="rounded-full bg-teal-700 px-8 py-4 text-xl font-semibold text-white"
          >
            إنشاء النشاط التجاري والبدء
          </Link>
          <p className="text-sm opacity-70">خطوة واحدة فقط تفصلك عن أول طلب.</p>
        </nav>
      ) : clerkConfigured && supabaseConfigured && !signedOut ? (
        <nav className="flex gap-4">
          <Link
            href="/capture"
            className="rounded-full bg-teal-700 px-8 py-4 text-xl font-semibold text-white"
          >
            التقاط طلب
          </Link>
          <Link
            href="/orders"
            className="rounded-full border-2 border-teal-700 px-8 py-4 text-xl font-semibold text-teal-700"
          >
            الطلبات
          </Link>
        </nav>
      ) : clerkConfigured && supabaseConfigured ? (
        <nav className="flex gap-4">
          <Link
            href="/sign-in"
            className="rounded-full bg-teal-700 px-8 py-4 text-xl font-semibold text-white"
          >
            تسجيل الدخول
          </Link>
          <Link
            href="/sign-up"
            className="rounded-full border-2 border-teal-700 px-8 py-4 text-xl font-semibold text-teal-700"
          >
            إنشاء حساب
          </Link>
        </nav>
      ) : (
        <>
          <nav className="flex gap-4">
            <Link
              href="/sign-in"
              className="rounded-full bg-teal-700 px-8 py-4 text-xl font-semibold text-white"
            >
              تسجيل الدخول
            </Link>
            <Link
              href="/sign-up"
              className="rounded-full border-2 border-teal-700 px-8 py-4 text-xl font-semibold text-teal-700"
            >
              إنشاء حساب
            </Link>
          </nav>
          <section className="w-full max-w-md rounded-2xl border p-4 text-sm leading-7">
            <h2 className="mb-2 font-semibold">حالة الإعداد</h2>
            <p>‏Clerk (تسجيل الدخول والمنظمات): {clerkConfigured ? "مُهيّأ ✓" : "غير مُهيّأ بعد ✗"}</p>
            <p>‏Supabase (قاعدة البيانات): {supabaseConfigured ? "مُهيّأ ✓" : "غير مُهيّأ بعد ✗"}</p>
            <p className="mt-2 opacity-70">
              ربط المشاريع الحقيقية يتم بإضافة المفاتيح في <code dir="ltr">web/.env.local</code>{" "}
              (انظر <code dir="ltr">web/.env.example</code>).
            </p>
          </section>
        </>
      )}
    </main>
  );
}

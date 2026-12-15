import Link from "next/link";
import { getSessionBusiness } from "./session";

/** Owner-facing blocked-state notice with the next action, never a dead end. */
export function ConfigNotice({ error }: { error: string }) {
  const messages: Record<string, string> = {
    auth_not_configured: "تسجيل الدخول غير مُفعّل بعد على هذا الخادم.",
    supabase_not_configured: "قاعدة البيانات غير مُهيّأة بعد على هذا الخادم.",
    unauthorized: "سجّل الدخول أولاً للمتابعة.",
    no_business: "لم تُنشئ نشاطك التجاري بعد — خطوة واحدة وتكمل في دقيقة.",
  };
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-8 text-center">
      <p className="max-w-md text-lg">{messages[error] ?? error}</p>
      {error === "unauthorized" && (
        <>
          <Link
            href="/sign-in"
            className="rounded-full bg-teal-700 px-8 py-4 text-xl font-semibold text-white"
          >
            تسجيل الدخول
          </Link>
          <Link href="/sign-up" className="font-semibold text-teal-700 underline">
            ليس لديك حساب؟ أنشئ حساباً جديداً
          </Link>
        </>
      )}
      {error === "no_business" && (
        <Link
          href="/setup"
          className="rounded-full bg-teal-700 px-8 py-4 text-xl font-semibold text-white"
        >
          إنشاء النشاط التجاري
        </Link>
      )}
    </main>
  );
}

export async function requireBusinessPage() {
  const session = await getSessionBusiness();
  return session;
}

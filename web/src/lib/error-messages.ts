/** Map API error codes to owner-facing Arabic. Raw codes/internal messages
 *  must never reach the UI (they read as bugs and leak internals). */

const MESSAGES: Record<string, string> = {
  invalid_phone: "رقم الهاتف غير صحيح — تأكد أنه رقم موبايل مصري (11 رقماً يبدأ بـ 01).",
  inbox_item_not_draft: "هذا الطلب تم تأكيده من قبل أو لم يعد موجوداً.",
  order_not_found: "الطلب غير موجود أو ليس ضمن طلباتك.",
  invalid_transition: "لا يمكن تغيير حالة الطلب إلى هذه الحالة من حالته الحالية.",
  text_required: "الصق رسالة الطلب أولاً.",
  text_too_long: "الرسالة طويلة جداً — الصق رسالة الطلب فقط.",
  file_missing: "لم يتم اختيار ملف.",
  image_too_large: "الصورة كبيرة جداً (الحد الأقصى 10 ميجابايت).",
  audio_too_large: "الملف الصوتي كبير جداً (الحد الأقصى 25 ميجابايت).",
  unsupported_media_type: "نوع الملف غير مدعوم — ارفع صورة أو رسالة صوتية.",
  unauthorized: "سجّل الدخول أولاً.",
  no_business: "ليس لديك نشاط تجاري بعد — أنشئه أولاً من صفحة البداية.",
  business_exists: "لديك نشاط تجاري بالفعل.",
  create_failed: "تعذّر إنشاء النشاط التجاري. حاول مرة أخرى.",
  confirm_failed: "تعذّر تأكيد الطلب. حاول مرة أخرى.",
  transition_failed: "تعذّر تغيير حالة الطلب. حاول مرة أخرى.",
  ingest_failed: "تعذّر حفظ الطلب. حاول مرة أخرى.",
  auth_not_configured: "تسجيل الدخول غير مُفعّل بعد.",
  supabase_not_configured: "قاعدة البيانات غير مُهيّأة بعد.",
};

const PREFIXES: Array<[string, string]> = [
  ["invalid_transition:", MESSAGES.invalid_transition],
];

export function arabicError(code: string | undefined | null, status?: number): string {
  if (code) {
    if (MESSAGES[code]) return MESSAGES[code];
    for (const [prefix, msg] of PREFIXES) {
      if (code.startsWith(prefix)) return msg;
    }
  }
  return status ? `حدث خطأ (رمز ${status}). حاول مرة أخرى.` : "حدث خطأ غير متوقع. حاول مرة أخرى.";
}

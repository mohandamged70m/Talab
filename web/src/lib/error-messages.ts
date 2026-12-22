import type { Locale } from "./i18n";

/** Map API error codes to owner-facing copy in the UI locale. Raw
 *  codes/internal messages must never reach the UI (they read as bugs
 *  and leak internals). */

const MESSAGES: Record<Locale, Record<string, string>> = {
  ar: {
    invalid_phone: "رقم الهاتف غير صحيح — تأكد أنه رقم موبايل مصري (11 رقماً يبدأ بـ 01).",
    capture_not_pending: "هذا الطلب تم تأكيده من قبل أو لم يعد مسودة.",
    capture_not_found: "المسودة غير موجودة أو ليست ضمن حسابك.",
    unpriced_items: "بعض المنتجات ليس لها سعر معروف — راجع المسودة وأضف السعر قبل التأكيد.",
    customer_has_orders: "لا يمكن حذف عميل لديه طلبات — احتفظ به لسجل الطلبات.",
    customer_not_found: "العميل غير موجود أو ليس ضمن عملائك.",
    order_not_found: "الطلب غير موجود أو ليس ضمن طلباتك.",
    order_item_not_found: "المنتج غير موجود في هذا الطلب.",
    invalid_transition: "لا يمكن تغيير حالة الطلب إلى هذه الحالة من حالته الحالية.",
    text_required: "الصق رسالة الطلب أولاً.",
    text_too_long: "الرسالة طويلة جداً — الصق رسالة الطلب فقط.",
    file_missing: "لم يتم اختيار ملف.",
    image_too_large: "الصورة كبيرة جداً (الحد الأقصى 10 ميجابايت).",
    audio_too_large: "الملف الصوتي كبير جداً (الحد الأقصى 25 ميجابايت).",
    unsupported_media_type: "نوع الملف غير مدعوم — ارفع صورة أو رسالة صوتية.",
    unauthorized: "سجّل الدخول أولاً.",
    no_seller: "ليس لديك نشاط تجاري بعد — أنشئه أولاً من صفحة البداية.",
    seller_exists: "لديك نشاط تجاري بالفعل.",
    create_failed: "تعذّر إنشاء النشاط التجاري. حاول مرة أخرى.",
    confirm_failed: "تعذّر تأكيد الطلب. حاول مرة أخرى.",
    transition_failed: "تعذّر تغيير حالة الطلب. حاول مرة أخرى.",
    ingest_failed: "تعذّر حفظ الطلب. حاول مرة أخرى.",
    orders_failed: "تعذّر تحميل الطلبات. حاول مرة أخرى.",
    summary_failed: "تعذّر تحميل ملخص اليوم. حاول مرة أخرى.",
    customers_failed: "تعذّر تحميل العملاء. حاول مرة أخرى.",
    customer_update_failed: "تعذّر تحديث بيانات العميل. حاول مرة أخرى.",
    customer_delete_failed: "تعذّر حذف العميل. حاول مرة أخرى.",
    product_exists: "يوجد منتج بنفس الاسم بالفعل.",
    product_not_found: "المنتج غير موجود أو ليس ضمن منتجاتك.",
    products_failed: "تعذّر تحميل المنتجات. حاول مرة أخرى.",
    product_create_failed: "تعذّر إضافة المنتج. حاول مرة أخرى.",
    product_update_failed: "تعذّر تحديث المنتج. حاول مرة أخرى.",
    product_delete_failed: "تعذّر حذف المنتج. حاول مرة أخرى.",
    templates_update_failed: "تعذّر حفظ الرسائل. حاول مرة أخرى.",
    order_delete_failed: "تعذّر حذف الطلب. حاول مرة أخرى.",
    capture_discard_failed: "تعذّر تجاهل المسودة. حاول مرة أخرى.",
    export_failed: "تعذّر تصدير الطلبات. حاول مرة أخرى.",
    invalid_input: "البيانات المُرسلة غير صحيحة — راجع الحقول وحاول مرة أخرى.",
    invalid_status: "حالة الطلب غير صحيحة.",
    auth_not_configured: "تسجيل الدخول غير مُفعّل بعد.",
    supabase_not_configured: "قاعدة البيانات غير مُهيّأة بعد.",
  },
  en: {
    invalid_phone: "That phone number isn't valid — make sure it's an Egyptian mobile number (01 followed by 9 digits).",
    capture_not_pending: "This order was already confirmed or is no longer a draft.",
    capture_not_found: "That draft doesn't exist or isn't yours.",
    unpriced_items: "Some items have no known price — review the draft and add prices before confirming.",
    customer_has_orders: "A customer with orders can't be deleted — keep them for order history.",
    customer_not_found: "That customer doesn't exist or isn't yours.",
    order_not_found: "That order doesn't exist or isn't yours.",
    order_item_not_found: "That item doesn't exist on this order.",
    invalid_transition: "This order can't move to that status from its current status.",
    text_required: "Paste the order message first.",
    text_too_long: "That message is too long — paste just the order message.",
    file_missing: "No file was selected.",
    image_too_large: "That image is too large (10 MB max).",
    audio_too_large: "That audio file is too large (25 MB max).",
    unsupported_media_type: "That file type isn't supported — upload an image or a voice note.",
    unauthorized: "Sign in first.",
    no_seller: "You don't have a business yet — create one from the start page first.",
    seller_exists: "You already have a business.",
    create_failed: "Couldn't create your business. Try again.",
    confirm_failed: "Couldn't confirm the order. Try again.",
    transition_failed: "Couldn't change the order status. Try again.",
    ingest_failed: "Couldn't save the order. Try again.",
    orders_failed: "Couldn't load orders. Try again.",
    summary_failed: "Couldn't load today's summary. Try again.",
    customers_failed: "Couldn't load customers. Try again.",
    customer_update_failed: "Couldn't update the customer. Try again.",
    customer_delete_failed: "Couldn't delete the customer. Try again.",
    product_exists: "A product with this name already exists.",
    product_not_found: "That product doesn't exist or isn't yours.",
    products_failed: "Couldn't load products. Try again.",
    product_create_failed: "Couldn't add the product. Try again.",
    product_update_failed: "Couldn't update the product. Try again.",
    product_delete_failed: "Couldn't delete the product. Try again.",
    templates_update_failed: "Couldn't save the messages. Try again.",
    order_delete_failed: "Couldn't delete the order. Try again.",
    capture_discard_failed: "Couldn't discard the draft. Try again.",
    export_failed: "Couldn't export orders. Try again.",
    invalid_input: "The submitted data isn't valid — check the fields and try again.",
    invalid_status: "That order status isn't valid.",
    auth_not_configured: "Sign-in isn't enabled yet.",
    supabase_not_configured: "The database isn't configured yet.",
  },
};

const FALLBACK: Record<Locale, string> = {
  ar: "حدث خطأ غير متوقع. حاول مرة أخرى.",
  en: "Something went wrong. Try again.",
};

function fallbackWithStatus(locale: Locale, status?: number): string {
  if (!status) return FALLBACK[locale];
  return locale === "ar"
    ? `حدث خطأ (رمز ${status}). حاول مرة أخرى.`
    : `Something went wrong (error ${status}). Try again.`;
}

export function localizedError(
  code: string | undefined | null,
  status?: number,
  locale: Locale = "ar",
): string {
  const messages = MESSAGES[locale];
  if (code) {
    if (messages[code]) return messages[code];
    if (code.startsWith("invalid_transition:")) return messages.invalid_transition;
  }
  return fallbackWithStatus(locale, status);
}

/** Back-compat wrapper (Arabic default). */
export function arabicError(code: string | undefined | null, status?: number): string {
  return localizedError(code, status, "ar");
}

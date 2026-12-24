export type Locale = 'ar' | 'en';
export type Listing = {
  id: string; title: string; model: string; city: string; condition: string;
  price_piasters: number; image_url: string; is_sample: boolean; seller_type: string; currency?: 'EGP' | 'SAR' | 'AED' | 'USD';
};
export const words = {
  ar: {
    brand: 'فوموديل', market: 'السوق', inspection: 'فحص ذكي', rewards: 'مكافآت', wallet: 'محفظتي',
    heading: 'اكتشف عروض الإلكترونيات', intro: 'تابع السوق وعروض الإلكترونيات والإكسسوارات.',
    sell: 'اعرض جهازك', search: 'ابحث عن موديل أو مدينة', all: 'الكل', latest: 'أحدث العروض',
    catalog: 'دليل الأجهزة', published: 'إعلان منشور', offer: 'تقديم عرض', buy: 'شراء الآن',
    noResults: 'لا توجد نتائج مطابقة.', loading: 'جار تحميل الإعلانات…', failed: 'تعذر تحميل الإعلانات.',
    close: 'إغلاق', amount: 'قيمة العرض بالجنيه المصري', promo: 'رمز الخصم', submit: 'متابعة',
    signin: 'تسجيل الدخول', email: 'البريد الإلكتروني', send: 'إرسال رمز الدخول', code: 'رمز الدخول',
    verify: 'تأكيد الرمز', sent: 'أُرسل رمز الدخول إلى بريدك الإلكتروني.', error: 'تعذر إكمال العملية.',
    catalogOnly: 'هذا الموديل متاح للاستكشاف في دليل الأجهزة.',
    promoUnavailable: 'تطبيق الخصم على الطلب غير متاح حالياً. احذف الرمز للمتابعة بالسعر الكامل.',
    order: 'تم إنشاء الطلب بانتظار الدفع.', offered: 'تم إرسال العرض.', fee: 'الرسوم',
    inspectionFee: 'رسوم الفحص الثابتة 500 ج.م', care: 'حقيبة العناية 649 ج.م',
    individual: 'عمولة الأفراد 7%', shop: 'عمولة المتاجر المعتمدة 4.5%',
    terms: 'الشروط', privacy: 'الخصوصية', refund: 'الاسترجاع والاسترداد',
    unavailable: 'هذه الخدمة غير متاحة حالياً.', back: 'العودة إلى السوق',
    verified: 'مراجعة من عملية تسليم موثقة', reviews: 'المراجعات', admin: 'الإدارة',
    signInRequired: 'سجل الدخول للمتابعة.', invalid: 'أدخل قيمة صحيحة.',
  },
  en: {
    brand: 'FomoDeal', market: 'Market', inspection: 'Smart inspection', rewards: 'Rewards', wallet: 'My wallet',
    heading: 'Discover electronics offers', intro: 'Follow the market and electronics and accessory listings.',
    sell: 'List your device', search: 'Search by model or city', all: 'All', latest: 'Latest listings',
    catalog: 'Device guide', published: 'Published listing', offer: 'Make offer', buy: 'Buy now',
    noResults: 'No matching listings.', loading: 'Loading listings…', failed: 'Unable to load listings.',
    close: 'Close', amount: 'Offer amount in EGP', promo: 'Promo code', submit: 'Continue',
    signin: 'Sign in', email: 'Email address', send: 'Send sign-in code', code: 'Sign-in code',
    verify: 'Verify code', sent: 'A sign-in code was sent to your email.', error: 'Unable to complete the operation.',
    catalogOnly: 'This model is available in the device guide.',
    promoUnavailable: 'Discount redemption is currently unavailable. Remove the code to continue at full price.',
    order: 'Order created, awaiting payment.', offered: 'Offer sent.', fee: 'Fees',
    inspectionFee: 'Fixed inspection fee EGP 500', care: 'Care Kit EGP 649',
    individual: 'Individual commission 7%', shop: 'Certified shop commission 4.5%',
    terms: 'Terms', privacy: 'Privacy', refund: 'Returns and refunds',
    unavailable: 'This service is currently unavailable.', back: 'Back to market',
    verified: 'Verified handover review', reviews: 'Reviews', admin: 'Administration',
    signInRequired: 'Sign in to continue.', invalid: 'Enter a valid amount.',
  }
};
export function money(piasters: number, locale: Locale) {
  return new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', {maximumFractionDigits: 2}).format(piasters / 100) + (locale === 'ar' ? ' ج.م' : ' EGP');
}
export function commissionBps(seller: string) { return seller === 'certified_hub' ? 450 : 700; }
export function commission(price: number, seller: string) { return Math.round(price * commissionBps(seller) / 10000); }

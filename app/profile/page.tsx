import Link from 'next/link';
import { Store, Users, Wallet } from 'lucide-react';

export const metadata = { title: 'حسابي | فوموديل', description: 'إدارة حساب المشتري أو التاجر أو الشريك على فوموديل.' };

export default function ProfileHub() {
  return <main className="profile-hub" dir="rtl">
    <p className="eyebrow">فوموديل</p><h1>حسابك في مكان واحد</h1>
    <p>اختر المساحة المناسبة. يمكنك تصفح السوق كضيف ومتابعة الطلبات من صفحة طلباتي.</p>
    <nav aria-label="مساحات الحساب">
      <Link href="/wallet"><Wallet/> <span><strong>طلباتي ومحفظتي</strong><small>تابع الطلبات ورمز الاستلام</small></span></Link>
      <Link href="/merchants"><Store/> <span><strong>مساحة التاجر · FomoOS</strong><small>المخزون والمبيعات وأدوات المتجر</small></span></Link>
      <Link href="/partners"><Users/> <span><strong>مساحة الشريك</strong><small>روابط الإحالة والرصيد</small></span></Link>
    </nav>
  </main>;
}

'use client';

import Image from 'next/image';
import Link from 'next/link';
import { QrCode, Store, UserRound } from 'lucide-react';
import type { Locale } from '@/lib/market';

export function SiteHeader({ locale, onToggle }: { locale: Locale; onToggle: () => void }) {
  const ar = locale === 'ar';
  return <header className="sboba-site-header" dir={ar ? 'rtl' : 'ltr'}>
    <Link className="sboba-wordmark" href="/" aria-label={ar ? 'سبوبة، الرئيسية' : 'SBOBA home'}>
      <Image src="/brand/sboba-bell.png" alt="" width={48} height={48} priority />
      {ar ? <Image className="sboba-wordmark-ar" src="/brand/sboba-wordmark-ar.jpg" alt="سبوبة" width={88} height={35} priority /> : <span className="sboba-wordmark-en">SBOBA</span>}
    </Link>
    <nav className="sboba-header-actions" aria-label={ar ? 'إجراءات الحساب' : 'Account actions'}>
      <Link className="sboba-header-partner" href="/partner"><QrCode size={16}/><span>{ar ? 'شريك QR 💸' : 'Partner QR 💸'}</span></Link>
      <Link className="sboba-header-sell" href="/merchants"><Store size={16}/><span>{ar ? 'ابدأ البيع' : 'Start selling'}</span></Link>
      <button className="sboba-language-toggle" type="button" onClick={onToggle} aria-label={ar ? 'Switch to English' : 'التبديل إلى العربية'}>{ar ? 'EN' : 'AR'}</button>
      <Link className="sboba-profile-link" href="/profile" aria-label={ar ? 'الملف الشخصي' : 'Profile'}><UserRound size={18}/></Link>
    </nav>
  </header>;
}

'use client';

import Link from 'next/link';
import { BellRing, ArrowLeft } from 'lucide-react';

export function DopamineRewardCard() {
  return <aside className="mosta-reward-card" role="status">
    <BellRing size={20} aria-hidden="true" />
    <div><strong>تم تأكيد طلبك مع فوموديل 🎉</strong><small>تابع حالة الطلب ورمز الاستلام من طلباتي.</small></div>
    <Link href="/wallet" aria-label="متابعة الطلب"><ArrowLeft size={18}/></Link>
  </aside>;
}

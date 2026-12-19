
'use client';

import React, { useState } from 'react';
import { ShieldCheck, Sparkles, Search, Tag, CheckCircle2, ArrowUpLeft } from 'lucide-react';

const CATEGORIES = ['الكل', 'iPhone 16', 'iPhone 15', 'iPhone 14', 'iPhone 13', 'إكسسوارات الجملة'];

const SAMPLE_DEVICES = [
  {
    id: '1',
    model: 'iPhone 15 Pro Max',
    storage: '256GB',
    color: 'تيتانيوم طبيعي',
    battery: 96,
    price: 41500,
    territory: 'مدينة نصر',
    status: 'pre_certified',
    badge: 'مفحوص ومختوم ✓',
  },
  {
    id: '2',
    model: 'iPhone 14 Pro',
    storage: '128GB',
    color: 'بنفسجي داكن',
    battery: 91,
    price: 31000,
    territory: 'مول البستان • وسط البلد',
    status: 'ready_for_inspection',
    badge: 'جاهز للفحص المعتمد 🛡️',
  },
  {
    id: '3',
    model: 'باقة الحماية الأصلية (20W GaN + جراب + حماية)',
    storage: 'لكل الموديلات',
    color: 'أبيض / شفاف',
    battery: 100,
    price: 299,
    territory: 'توصيل فوري',
    status: 'accessory_bundle',
    badge: 'سعر الجملة 🔥',
  },
];

export default function TofahatHomePage() {
  const [selectedCat, setSelectedCat] = useState('الكل');
  const [searchQuery, setSearchQuery] = useState('');

  return (
    <div dir="rtl" className="min-h-screen bg-[#FFFFFF] text-[#0A0A0A] pb-28 font-sans">
      {/* Top Apple Glass Header */}
      <header className="sticky top-0 z-30 backdrop-blur-2xl bg-white/85 border-b border-black/[0.06] px-4 py-3.5">
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-[#0A0A0A] flex items-center justify-center shadow-sm">
              <span className="text-[#00E676] font-black text-lg"></span>
            </div>
            <div>
              <h1 className="font-black text-lg tracking-tight leading-none">تفاحات | Tofahat</h1>
              <span className="text-[11px] text-gray-500 font-medium">القاهرة الكبرى • فحص وضمان معتمد</span>
            </div>
          </div>

          <button className="px-3.5 py-1.5 rounded-full bg-[#F8F9FA] border border-black/[0.08] text-xs font-bold flex items-center gap-1.5 active:scale-95 transition">
            <Sparkles className="w-3.5 h-3.5 text-[#00C853]" />
            <span>سعر جهازي؟</span>
          </button>
        </div>

        {/* Search Bar */}
        <div className="max-w-2xl mx-auto mt-3 relative">
          <Search className="w-4 h-4 text-gray-400 absolute right-3.5 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث عن آيفون مفحوص أو إكسسوار بسعر الجملة..."
            className="w-full bg-[#F8F9FA] border border-black/[0.06] rounded-2xl pr-10 pl-4 py-2.5 text-sm focus:outline-none focus:border-[#00C853]"
          />
        </div>
      </header>

      {/* Hero Trust Banner */}
      <main className="max-w-2xl mx-auto px-4 pt-4 space-y-5">
        <div className="p-5 rounded-3xl bg-[#0A0A0A] text-white relative overflow-hidden shadow-lg">
          <div className="relative z-10 space-y-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#00C853]/20 text-[#00E676] text-xs font-bold">
              <ShieldCheck className="w-3.5 h-3.5" />
              ضمان الفحص بـ 15 نقطة + كيس أمان مختوم
            </span>
            <h2 className="text-xl font-extrabold leading-snug">
              بيع واشتري الآيفون بأمان تام في 30 دقيقة
            </h2>
            <p className="text-xs text-gray-300">
              اعرض جهازك مجاناً من بيتك، أو قدّم سعرك مباشرة على الأجهزة المفحوصة في أقرب مركز معتمد.
            </p>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCat(cat)}
              className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all ${
                selectedCat === cat
                  ? 'bg-[#0A0A0A] text-white shadow-sm'
                  : 'bg-[#F8F9FA] text-gray-700 border border-black/[0.05]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Devices & Wholesale Feed */}
        <div className="space-y-3.5">
          {SAMPLE_DEVICES.map((item) => (
            <div
              key={item.id}
              className="p-4 rounded-3xl bg-white border border-black/[0.07] shadow-[0_6px_24px_rgba(0,0,0,0.03)] space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span
                    className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold mb-1.5 ${
                      item.status === 'pre_certified'
                        ? 'bg-emerald-50 text-[#009639]'
                        : item.status === 'accessory_bundle'
                        ? 'bg-red-50 text-[#FF3B30]'
                        : 'bg-gray-100 text-gray-800'
                    }`}
                  >
                    {item.badge}
                  </span>
                  <h3 className="font-extrabold text-base text-[#0A0A0A]">{item.model}</h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {item.storage} • {item.color} • بطارية {item.battery}% • {item.territory}
                  </p>
                </div>

                <div className="text-end">
                  <p className="text-lg font-black text-[#0A0A0A]">{item.price.toLocaleString()} ج.م</p>
                  <p className="text-[11px] text-[#00C853] font-bold">
                    {item.status === 'accessory_bundle' ? 'شامل التوصيل' : '+ فحص معتمد 300 ج.م'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button className="py-2.5 px-3 rounded-2xl bg-[#F8F9FA] border border-black/[0.08] text-xs font-extrabold text-[#0A0A0A] active:scale-95 transition">
                  قدّم سعرك
                </button>
                <button
                  style={{ background: 'linear-gradient(180deg, #00E676 0%, #00C853 100%)' }}
                  className="py-2.5 px-3 rounded-2xl text-white text-xs font-extrabold shadow-[inset_0_1px_1px_rgba(255,255,255,0.6),0_6px_16px_rgba(0,200,83,0.25)] flex items-center justify-center gap-1 active:scale-95 transition"
                >
                  <span>اشترِ الآن</span>
                  <ArrowUpLeft className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </main>

      {/* Floating 4-Tab Apple Glass Bottom Dock */}
      <nav className="fixed bottom-4 inset-x-4 max-w-md mx-auto backdrop-blur-2xl bg-white/90 border border-black/[0.08] rounded-full px-6 py-3 shadow-[0_10px_30px_rgba(0,0,0,0.08)] flex items-center justify-between text-xs font-bold">
        <button className="text-[#00C853] flex flex-col items-center gap-0.5">
          <Tag className="w-4 h-4" />
          <span>السوق</span>
        </button>
        <button className="text-gray-500 hover:text-[#0A0A0A] flex flex-col items-center gap-0.5">
          <ShieldCheck className="w-4 h-4" />
          <span>افحص وبيع</span>
        </button>
        <button className="text-gray-500 hover:text-[#0A0A0A] flex flex-col items-center gap-0.5">
          <Sparkles className="w-4 h-4" />
          <span>مكافآت</span>
        </button>
        <button className="text-gray-500 hover:text-[#0A0A0A] flex flex-col items-center gap-0.5">
          <CheckCircle2 className="w-4 h-4" />
          <span>محفظتي</span>
        </button>
      </nav>
    </div>
  );
}

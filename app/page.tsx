'use client';

import { useMemo, useState } from 'react';
import { Search, Tag, ShieldCheck, Gift, Wallet, ArrowUpLeft, Sparkles, Heart } from 'lucide-react';

const products = [
  { id:'demo-01', name:'iPhone 15 Pro Max', detail:'256GB · تيتانيوم', price:41500, category:'iPhone', city:'القاهرة', demo:true },
  { id:'demo-02', name:'iPhone 14 Pro', detail:'128GB · بنفسجي داكن', price:31000, category:'iPhone', city:'الجيزة', demo:true },
  { id:'demo-03', name:'باقة شاحن وحماية', detail:'ملحقات · عرض توضيحي', price:299, category:'إكسسوارات', city:'القاهرة', demo:true },
  { id:'demo-04', name:'Samsung Galaxy S24', detail:'256GB · أسود', price:28500, category:'Samsung', city:'الإسكندرية', demo:true },
];
const categories = ['الكل','iPhone','Samsung','إكسسوارات'];
const money = (n:number) => new Intl.NumberFormat('ar-EG').format(n) + ' ج.م';

export default function Home() {
  const [query,setQuery] = useState('');
  const [category,setCategory] = useState('الكل');
  const [message,setMessage] = useState('');
  const [tab,setTab] = useState('السوق');
  const filtered = useMemo(() => products.filter(p =>
    (category === 'الكل' || p.category === category) &&
    (p.name + ' ' + p.detail + ' ' + p.city).toLowerCase().includes(query.toLowerCase())
  ),[query,category]);

  const pending = (name:string) => setMessage(name + ' غير مفعّل بعد. لم يتم إنشاء طلب أو خصم أي مبلغ.');

  return <main dir="rtl" className="min-h-screen bg-white text-[#0A0A0A] pb-28">
    <header className="sticky top-0 z-30 border-b border-black/[.06] bg-white/85 px-4 py-3 backdrop-blur-2xl">
      <div className="mx-auto flex max-w-5xl items-center justify-between">
        <a href="/" className="flex items-center gap-2.5">
          <span className="grid h-10 w-10 place-items-center rounded-2xl bg-[#0A0A0A] text-lg font-black text-[#00E676]">ت</span>
          <span><b className="block text-lg leading-none">تفاحات</b><small className="text-[11px] text-neutral-500">TOFAHAT · سوق الأجهزة</small></span>
        </a>
        <button onClick={()=>pending('تقييم الجهاز بالذكاء الاصطناعي')} className="flex items-center gap-2 rounded-full border border-black/10 bg-neutral-50 px-3 py-2 text-xs font-bold"><Sparkles size={15} className="text-[#00C853]"/> قيّم جهازي</button>
      </div>
      <div className="relative mx-auto mt-3 max-w-5xl">
        <Search size={17} className="absolute right-3.5 top-3 text-neutral-400"/>
        <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="ابحث عن جهاز أو موديل..." className="w-full rounded-2xl border border-black/[.07] bg-[#F7F8F7] py-3 pr-10 pl-4 text-sm outline-none focus:border-[#00C853]"/>
      </div>
    </header>

    <section className="mx-auto max-w-5xl space-y-6 px-4 pt-5">
      <div className="relative overflow-hidden rounded-[28px] bg-[#0A0A0A] p-6 text-white sm:p-9">
        <div className="absolute -left-10 -top-16 h-48 w-48 rounded-full bg-[#00C853]/20 blur-3xl"/>
        <div className="relative max-w-xl space-y-3">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold text-[#9BFFC2]"><ShieldCheck size={15}/> تجربة سوق واضحة وشفافة</span>
          <h1 className="text-3xl font-black leading-tight sm:text-4xl">جهازك القادم يبدأ من تفاحات.</h1>
          <p className="max-w-lg text-sm leading-7 text-white/70">تصفّح الأجهزة، قارن الأسعار، واستكشف خيارات البيع والفحص. كل إعلان يوضح حالته ومصدر بياناته.</p>
          <button onClick={()=>pending('إضافة إعلان')} className="inline-flex items-center gap-2 rounded-full bg-gradient-to-b from-[#00E676] to-[#00C853] px-5 py-3 text-sm font-extrabold text-[#06210F]">اعرض جهازك <ArrowUpLeft size={16}/></button>
        </div>
      </div>

      <div className="flex items-end justify-between"><div><h2 className="text-xl font-black">السوق</h2><p className="mt-1 text-xs text-neutral-500">استكشف الأجهزة والملحقات</p></div><span className="text-xs text-neutral-400">{filtered.length} عناصر</span></div>
      <div className="flex gap-2 overflow-x-auto pb-1">{categories.map(c=><button key={c} onClick={()=>setCategory(c)} className={'whitespace-nowrap rounded-full px-4 py-2 text-xs font-bold '+(category===c?'bg-[#0A0A0A] text-white':'border border-black/[.07] bg-neutral-50 text-neutral-700')}>{c}</button>)}</div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map(p=><article key={p.id} className="overflow-hidden rounded-3xl border border-black/[.07] bg-white shadow-[0_8px_28px_rgba(0,0,0,.035)]">
          <div className="grid aspect-[5/3] place-items-center bg-gradient-to-br from-neutral-50 to-neutral-100"><div className="text-center"><div className="text-6xl">📱</div><small className="text-[10px] text-neutral-400">صورة توضيحية</small></div></div>
          <div className="space-y-3 p-4">
            <div className="flex items-center justify-between"><span className="rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-800">بيانات تجريبية</span><span className="text-[10px] text-neutral-500">{p.city}</span></div>
            <div><h3 className="font-extrabold">{p.name}</h3><p className="mt-1 text-xs text-neutral-500">{p.detail}</p></div>
            <p className="text-xl font-black">{money(p.price)}</p>
            <div className="grid grid-cols-2 gap-2"><button onClick={()=>pending('تقديم عرض سعر')} className="rounded-xl border border-black/10 bg-neutral-50 py-3 text-xs font-extrabold">قدّم سعرك</button><button onClick={()=>pending('الشراء')} className="rounded-xl bg-gradient-to-b from-[#00E676] to-[#00C853] py-3 text-xs font-extrabold text-[#06210F]">اشترِ الآن</button></div>
          </div>
        </article>)}
      </div>
      {filtered.length===0 && <div className="rounded-3xl border border-dashed border-neutral-300 p-10 text-center text-sm text-neutral-500">لا توجد نتائج مطابقة.</div>}
      {message && <div role="status" className="fixed bottom-24 left-4 right-4 z-50 mx-auto max-w-lg rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950 shadow-xl">{message}<button onClick={()=>setMessage('')} className="mr-3 font-black">إغلاق</button></div>}
    </section>

    <nav aria-label="التنقل الرئيسي" className="fixed inset-x-3 bottom-3 z-40 mx-auto flex max-w-md items-center justify-around rounded-full border border-black/10 bg-white/90 px-3 py-3 shadow-xl backdrop-blur-2xl">
      {[['السوق',Tag],['فحص ذكي',ShieldCheck],['مكافآت',Gift],['محفظتي',Wallet]].map(([label,Icon]:any)=><button key={label} onClick={()=>{setTab(label as string);if(label!=='السوق')pending(String(label));}} className={'flex flex-col items-center gap-1 text-[10px] font-bold '+(tab===label?'text-[#009639]':'text-neutral-500')}><Icon size={17}/><span>{label}</span></button>)}
    </nav>
    <footer className="mx-auto mt-10 flex max-w-5xl justify-center gap-5 px-4 text-xs text-neutral-500"><a href="/terms">الشروط</a><a href="/privacy">الخصوصية</a><a href="/refund-policy">الاسترداد</a></footer>
  </main>;
}

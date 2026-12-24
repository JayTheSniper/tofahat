'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Activity, Boxes, CircleDollarSign, RefreshCw, ShoppingBag } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from './site';

type Order = { id: string; listing_id: string; status: string; buyer_total_due_piasters: number; created_at: string; title?: string; currency: 'EGP' | 'SAR' };
type Inventory = { quantity: number };
type Sale = { total_piasters: number; quantity: number; currency: 'EGP' | 'SAR'; created_at: string };
function cash(value: number, currency: 'EGP' | 'SAR', ar: boolean) { return new Intl.NumberFormat(ar ? 'ar-EG' : 'en-US', { style: 'currency', currency, maximumFractionDigits: 0 }).format(value / 100); }
export function MerchantHubOverview({ merchantId, storeName }: { merchantId: string; storeName: string }) {
  const ar = useLocale() === 'ar';
  const [inventory, setInventory] = useState<Inventory[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const refresh = useCallback(async () => {
    const db = getSupabase(); if (!db) { setStatus('error'); return; }
    const { data: auth } = await db.auth.getUser();
    if (!auth.user) { setStatus('error'); return; }
    const dayStart = new Date(); dayStart.setHours(0, 0, 0, 0);
    const [stock, posSales, listings] = await Promise.all([
      db.from('pos_inventory').select('quantity').eq('merchant_id', merchantId).limit(200),
      db.from('merchant_pos_sales').select('total_piasters,quantity,currency,created_at').eq('merchant_id', merchantId).gte('created_at', dayStart.toISOString()).order('created_at', { ascending: false }).limit(1000),
      db.from('listings').select('id,title,currency').eq('merchant_id', merchantId).eq('is_sample', false).limit(100),
    ]);
    setInventory((stock.data || []) as Inventory[]);
    setSales((posSales.data || []) as Sale[]);
    const ids = (listings.data || []).map(row => row.id as string);
    if (ids.length) {
      const result = await db.from('orders').select('id,listing_id,status,buyer_total_due_piasters,created_at').in('listing_id', ids).order('created_at', { ascending: false }).limit(12);
      if (!result.error) {
        const details = new Map((listings.data || []).map(row => [row.id as string, { title: row.title as string, currency: ((row.currency as 'EGP' | 'SAR') || 'EGP') }]));
        setOrders(((result.data || []) as Omit<Order, 'currency'>[]).map(order => ({ ...order, ...(details.get(order.listing_id) || { title: ar ? 'طلب متجر' : 'Store order', currency: 'EGP' as const }) })));
      }
    } else setOrders([]);
    setStatus(stock.error || posSales.error ? 'error' : 'ready');
  }, [ar, merchantId]);
  useEffect(() => { const start = window.setTimeout(() => { void refresh(); }, 0); const timer = window.setInterval(() => { if (!document.hidden) void refresh(); }, 60_000); return () => { window.clearTimeout(start); window.clearInterval(timer); }; }, [refresh]);
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const todaySales = sales.filter(sale => Date.parse(sale.created_at) >= start.getTime());
  const todayTotals = todaySales.reduce((totals, sale) => { totals[sale.currency] += Number(sale.total_piasters || 0); return totals; }, { EGP: 0, SAR: 0 });
  const units = inventory.reduce((sum, item) => sum + Math.max(0, Number(item.quantity || 0)), 0);
  const pending = orders.filter(order => ['pending', 'paid', 'authorized', 'shipping'].includes(order.status));
  const orderLabel = (value: string) => ({ pending: ar ? 'بانتظار الدفع' : 'Awaiting payment', paid: ar ? 'مدفوع' : 'Paid', authorized: ar ? 'مؤكد' : 'Confirmed', shipping: ar ? 'قيد التوصيل' : 'Shipping', delivered: ar ? 'تم التسليم' : 'Delivered', cancelled: ar ? 'ملغي' : 'Cancelled' }[value] || value);
  return <section className="merchant-hub-overview" aria-label={ar ? 'ملخص المتجر' : 'Store overview'}>
    <header><div><p className="eyebrow">{ar ? 'لوحة المتجر' : 'STORE HUB'}</p><h2>{storeName}</h2><p>{ar ? 'ملخص حقيقي للمخزون والمبيعات والطلبات.' : 'A live view of real stock, sales, and marketplace orders.'}</p></div><button className="pill" type="button" onClick={() => void refresh()}><RefreshCw size={15}/>{ar ? 'تحديث' : 'Refresh'}</button></header>
    <nav aria-label={ar ? 'أقسام لوحة المتجر' : 'Store hub sections'}><a href="#merchant-hub-orders">{ar ? 'الطلبات' : 'Orders'}</a><a href="#merchant-pos">{ar ? 'المخزون' : 'Inventory'}</a><a href="#merchant-sales">{ar ? 'المبيعات والإيصالات' : 'Sales and receipts'}</a><a href="#merchant-account">{ar ? 'إعدادات المتجر' : 'Store settings'}</a></nav>
    <div className="merchant-hub-stats"><article><span><CircleDollarSign size={17}/></span><small>{ar ? 'مبيعات اليوم · نقطة البيع' : 'Today’s POS sales'}</small><strong>{cash(todayTotals.EGP, 'EGP', ar)}{todayTotals.SAR > 0 ? ` · ${cash(todayTotals.SAR, 'SAR', ar)}` : ''}</strong><em>{todaySales.length} {ar ? 'عملية' : 'sales'}</em></article><article><span><Boxes size={17}/></span><small>{ar ? 'وحدات المخزون المتاحة' : 'Units in stock'}</small><strong>{units}</strong><em>{inventory.length} {ar ? 'منتجاً' : 'items'}</em></article><article><span><ShoppingBag size={17}/></span><small>{ar ? 'طلبات السوق المفتوحة' : 'Open marketplace orders'}</small><strong>{pending.length}</strong><em>{orders.length} {ar ? 'آخر الطلبات' : 'recent orders'}</em></article></div>
    <section id="merchant-hub-orders" className="merchant-hub-orders"><div className="section-heading"><h3><Activity size={17}/>{ar ? 'طلبات السوق الأخيرة' : 'Recent marketplace orders'}</h3><Link href="/wallet">{ar ? 'متابعة الطلبات' : 'Track orders'}</Link></div>{status === 'loading' ? <p className="muted">{ar ? 'جار تحميل البيانات…' : 'Loading data…'}</p> : orders.length ? orders.slice(0, 5).map(order => <article key={order.id}><div><strong>{order.title}</strong><small>{new Date(order.created_at).toLocaleString(ar ? 'ar-EG' : 'en-US')}</small></div><span>{orderLabel(order.status)}</span><b>{cash(Number(order.buyer_total_due_piasters || 0), order.currency, ar)}</b></article>) : <p className="muted">{ar ? 'لا توجد طلبات سوق مسجلة لهذا المتجر بعد.' : 'No marketplace orders have been recorded for this store yet.'}</p>}{status === 'error' && <p className="muted" role="status">{ar ? 'بعض إحصاءات المتجر غير متاحة الآن.' : 'Some store stats are unavailable right now.'}</p>}</section>
  </section>;
}

import { Suspense } from 'react';
import { CategoryRoute } from '@/components/category-route';
export default function CategoryPage(){return <Suspense fallback={<main className="booking-explorer"><p>جار تحميل المنتجات…</p></main>}><CategoryRoute/></Suspense>;}

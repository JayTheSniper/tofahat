import { Suspense } from 'react';
import { BillingPanel } from '@/components/billing-panel';
export default function Page(){return <Suspense fallback={<p>…</p>}><BillingPanel/></Suspense>;}

'use client';
import { notFound, useParams } from 'next/navigation';
import { BookingStyleExplorer } from './booking-style-explorer';
const allowed=['phones','accessories','watches','fragrances','sale','computers','audio','gaming','electronics'];
export function CategoryRoute(){const {slug}=useParams<{slug:string}>();if(!allowed.includes(slug))notFound();return <BookingStyleExplorer categoryPage={slug} initialSort={slug==='sale'?'sale':'rating'}/>;}

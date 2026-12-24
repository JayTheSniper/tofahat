'use client';
import { useParams } from 'next/navigation';
import { BookingStyleExplorer } from './booking-style-explorer';
const allowed=['phones','accessories','watches','fragrances','sale','computers','audio','gaming','electronics'];
export function CategoryRoute(){const {slug}=useParams<{slug:string}>();const value=allowed.includes(slug)?slug:'phones';return <BookingStyleExplorer categoryPage={value} initialSort={value==='sale'?'sale':'rating'}/>;}

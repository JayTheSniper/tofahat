import { NextResponse } from 'next/server';
import { referralCode } from '@/lib/referral';

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const code = referralCode(slug);
  const target = new URL('/', request.url);
  if (code) target.searchParams.set('ref', code);
  return NextResponse.redirect(target, 307);
}

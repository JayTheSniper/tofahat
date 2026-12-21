export type AuctionCadencePhase = 'active' | 'once' | 'twice' | 'ended';

export function auctionCadencePhase(secondsRemaining: number): AuctionCadencePhase {
  if (secondsRemaining <= 0) return 'ended';
  if (secondsRemaining <= 1.5) return 'twice';
  if (secondsRemaining <= 3) return 'once';
  return 'active';
}

export function auctionCadenceLabel(phase: AuctionCadencePhase, locale: string): string {
  const ar = locale.startsWith('ar');
  switch (phase) {
    case 'once': return ar ? 'حراج · واحد' : 'Going once';
    case 'twice': return ar ? 'حراج · اثنين' : 'Going twice';
    case 'ended': return ar ? 'انتهى المزاد' : 'Auction ended';
    default: return ar ? 'المزاد مستمر' : 'Auction live';
  }
}

export function auctionCadenceVoice(phase: Exclude<AuctionCadencePhase, 'active' | 'ended'>, locale: string): string {
  if (locale.startsWith('ar')) return phase === 'once' ? 'حراج على السعر الحالي، واحد' : 'حراج على السعر الحالي، اثنين';
  return phase === 'once' ? 'Going once at the current price' : 'Going twice at the current price';
}

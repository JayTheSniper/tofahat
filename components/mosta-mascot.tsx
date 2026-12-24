'use client';

import { useState } from 'react';
import Image from 'next/image';

type Props = { size?: 'sm' | 'lg' | 'hero'; isThinking?: boolean; isSpeaking?: boolean; onClick?: () => void };

export function MostaMascot({ size = 'sm', isThinking = false, isSpeaking = false, onClick }: Props) {
  const [source, setSource] = useState('/brand/mosta-mascot.png');
  const active = isThinking || isSpeaking;
  return <span className={`mosta-mascot mosta-mascot-${size}${active ? ' is-active' : ''}`} aria-label="موستا" role={onClick ? 'button' : 'img'} tabIndex={onClick ? 0 : undefined} onClick={onClick} onKeyDown={event => { if (onClick && (event.key === 'Enter' || event.key === ' ')) onClick(); }}>
    <Image src={source} width={140} height={140} unoptimized alt="" onError={() => { if (source !== '/brand/fomodeal-bell.png') setSource('/brand/fomodeal-bell.png'); }} />
    <span className="mosta-equalizer" aria-hidden="true"><i/><i/><i/></span>
    <style jsx>{`
      .mosta-mascot{position:relative;display:inline-grid;place-items:center;flex:none;overflow:hidden;background:#0A0A0A;mix-blend-mode:lighten;border-radius:18px;vertical-align:middle}
      .mosta-mascot-sm{width:34px;height:34px}.mosta-mascot-lg{width:132px;height:132px;border-radius:30px;animation:mosta-float 4s ease-in-out infinite}.mosta-mascot-hero{width:140px;height:140px;border-radius:32px;animation:mosta-float 4s ease-in-out infinite}
      img{width:100%;height:100%;object-fit:contain}.mosta-equalizer{position:absolute;left:50%;top:50%;display:flex;align-items:center;gap:5px;transform:translate(-50%,-50%);opacity:0}
      .is-active .mosta-equalizer{opacity:1}.mosta-equalizer i{width:4px;height:12px;border-radius:9px;background:linear-gradient(#FFFBEB,#FFD600);box-shadow:0 0 9px #FFD600;animation:mosta-pulse .75s ease-in-out infinite alternate}.mosta-equalizer i:nth-child(2){height:21px;animation-delay:.18s}.mosta-equalizer i:nth-child(3){animation-delay:.36s}
      @keyframes mosta-float{50%{transform:translateY(-5px)}}@keyframes mosta-pulse{to{transform:scaleY(.45);opacity:.65}}@media(prefers-reduced-motion:reduce){.mosta-mascot,.mosta-equalizer i{animation:none}}
    `}</style>
  </span>;
}

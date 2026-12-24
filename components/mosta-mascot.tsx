'use client';

import { useState } from 'react';
import Image from 'next/image';

type Props = { size?: 'sm' | 'lg' | 'hero'; isThinking?: boolean; isListening?: boolean; isSpeaking?: boolean; onClick?: () => void };

export function MostaMascot({ size = 'sm', isThinking = false, isListening = false, isSpeaking = false, onClick }: Props) {
  const [source, setSource] = useState('/brand/sboba-bell.png');
  const active = isThinking || isListening || isSpeaking;
  return <span className={`mosta-mascot mosta-mascot-${size}${active ? ' is-active' : ''}`} aria-label="موستا، مساعد سبوبة" role={onClick ? 'button' : 'img'} tabIndex={onClick ? 0 : undefined} onClick={onClick} onKeyDown={event => { if (onClick && (event.key === 'Enter' || event.key === ' ')) onClick(); }}>
    <Image src={source} width={140} height={140} unoptimized alt="" onError={() => { if (source !== '/brand/app-icon-yellow.png') setSource('/brand/app-icon-yellow.png'); }} />
    <span className="mosta-equalizer" aria-hidden="true"><i/><i/><i/></span>
    <style jsx>{`
      .mosta-mascot{position:relative;display:inline-grid;place-items:center;flex:none;overflow:hidden;background:#ffd600;border:1px solid #ffd600;border-radius:18px;vertical-align:middle}
      .mosta-mascot-sm{width:34px;height:34px}.mosta-mascot-lg{width:132px;height:132px;border-radius:30px}.mosta-mascot-hero{width:140px;height:140px;border-radius:32px;perspective:500px;animation:mosta-sway 5.2s cubic-bezier(.45,.05,.55,.95) infinite;transform-origin:50% 8%;filter:drop-shadow(0 0 12px #ffd60022)}
      img{width:100%;height:100%;object-fit:contain}.mosta-equalizer{position:absolute;left:50%;top:50%;display:flex;align-items:center;gap:5px;transform:translate(-50%,-50%);opacity:0}
      .is-active .mosta-equalizer{opacity:1}.mosta-equalizer i{width:4px;height:12px;border-radius:9px;background:linear-gradient(#FFFBEB,#FFD600);box-shadow:0 0 9px #FFD600;animation:mosta-pulse .52s ease-in-out infinite alternate;transform-origin:center}.mosta-equalizer i:nth-child(2){height:21px;animation-delay:.13s}.mosta-equalizer i:nth-child(3){animation-delay:.26s}
      .mosta-mascot-hero::after{content:'';position:absolute;inset:5%;border-radius:inherit;pointer-events:none;background:linear-gradient(115deg,transparent 20%,#fff5 48%,transparent 70%);opacity:.26;animation:rim-glint 4.5s ease-in-out infinite}
      @keyframes mosta-sway{0%,100%{transform:translate3d(0,0,0) rotateZ(-5deg) rotateY(-8deg)}50%{transform:translate3d(0,-5px,0) rotateZ(5deg) rotateY(8deg)}}@keyframes rim-glint{50%{opacity:.55;filter:brightness(1.25)}}@keyframes mosta-pulse{to{transform:scaleY(.45);opacity:.65}}@media(prefers-reduced-motion:reduce){.mosta-mascot,.mosta-equalizer i,.mosta-mascot-hero::after{animation:none}}
    `}</style>
  </span>;
}

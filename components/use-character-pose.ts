'use client';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

export type CharacterPose = 'rest' | 'point' | 'seated';
const poses: CharacterPose[] = ['rest','point','seated'];

function choosePose(previous: CharacterPose, path: string): CharacterPose {
  const hour = new Date().getHours();
  const preferred: CharacterPose = /auction|inspection|sell/.test(path)
    ? 'point' : hour >= 20 || hour < 7 ? 'seated' : 'rest';
  const available = poses.filter(p=>p!==previous);
  return available.includes(preferred) && Math.random()<0.55
    ? preferred : available[Math.floor(Math.random()*available.length)];
}

export function useCharacterPose(scope: string) {
  const path=usePathname() || '/';
  const [pose,setPose]=useState<CharacterPose>('rest');
  useEffect(()=>{
    let previous: CharacterPose='rest';
    try {
      const saved=sessionStorage.getItem('tofahat-pose-'+scope);
      if(poses.includes(saved as CharacterPose)) previous=saved as CharacterPose;
    } catch {}
    const next=choosePose(previous,path);
    try { sessionStorage.setItem('tofahat-pose-'+scope,next); } catch {}
    queueMicrotask(()=>setPose(next));
  },[path,scope]);
  function changePose() {
    const next=choosePose(pose,path);
    setPose(next);
    try { sessionStorage.setItem('tofahat-pose-'+scope,next); } catch {}
  }
  return {pose,changePose};
}

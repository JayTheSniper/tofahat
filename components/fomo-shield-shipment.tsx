'use client';
import { useRef, useState } from 'react';
import { Camera, CircleCheck, ShieldCheck, Square } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from './site';

export function FomoShieldShipment({ orderId, onSubmitted }: { orderId: string; onSubmitted?: () => void }) {
  const locale = useLocale(), ar = locale === 'ar';
  const [imei, setImei] = useState(''), [clip, setClip] = useState<File | null>(null), [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0), [busy, setBusy] = useState(false), [message, setMessage] = useState('');
  const media = useRef<MediaRecorder | null>(null), stream = useRef<MediaStream | null>(null), timer = useRef<number | null>(null), started = useRef(0);
  function stopTracks() { stream.current?.getTracks().forEach(track => track.stop()); stream.current = null; }
  async function record() {
    if (recording) { media.current?.stop(); return; }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') { setMessage(ar ? 'الكاميرا غير متاحة؛ استخدم رفع الفيديو.' : 'Camera recording is unavailable; use video upload.'); return; }
    try {
      const camera = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      stream.current = camera;
      const mime = ['video/webm;codecs=vp9', 'video/webm', 'video/mp4'].find(value => MediaRecorder.isTypeSupported(value)) || '';
      const recorder = new MediaRecorder(camera, mime ? { mimeType: mime } : undefined), chunks: BlobPart[] = [];
      media.current = recorder;
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      recorder.onstop = () => {
        stopTracks(); setRecording(false);
        const type = recorder.mimeType || 'video/webm';
        setClip(new File([new Blob(chunks, { type })], `fomo-shield.${type.includes('mp4') ? 'mp4' : 'webm'}`, { type }));
      };
      recorder.start(); started.current = Date.now(); setSeconds(10); setRecording(true); setMessage('');
      timer.current = window.setInterval(() => setSeconds(Math.max(0, 10 - Math.floor((Date.now() - started.current) / 1000))), 250);
      window.setTimeout(() => { if (recorder.state === 'recording') recorder.stop(); if (timer.current) clearInterval(timer.current); }, 10_000);
    } catch { stopTracks(); setMessage(ar ? 'تعذر فتح الكاميرا. تحقق من إذن الكاميرا أو ارفع الفيديو.' : 'Camera permission failed. Allow camera access or upload a clip.'); }
  }
  async function submit(file = clip) {
    if (!file || !/^\d{4}$/.test(imei)) { setMessage(ar ? 'أدخل آخر أربعة أرقام واختر فيديو.' : 'Enter the last four digits and add a video.'); return; }
    const db = getSupabase(); if (!db) return;
    const { data: { session } } = await db.auth.getSession(); if (!session) { setMessage(ar ? 'سجّل الدخول للمتابعة.' : 'Sign in to continue.'); return; }
    const body = new FormData(); body.set('orderId', orderId); body.set('imeiLast4', imei); body.set('video', file);
    setBusy(true); setMessage('');
    try {
      const response = await fetch('/api/fomo-shield/shipment', { method: 'POST', headers: { Authorization: `Bearer ${session.access_token}` }, body });
      const data = await response.json() as { error?: string; message?: string };
      setMessage(response.ok ? (data.message || (ar ? 'تم التحقق.' : 'Evidence accepted.')) : (data.error || (ar ? 'تعذّر فحص الفيديو.' : 'Video review failed.')));
      if (response.ok) { setClip(null); onSubmitted?.(); }
    } catch { setMessage(ar ? 'تعذر الاتصال بخدمة الفحص.' : 'Could not reach video review.'); }
    finally { setBusy(false); }
  }
  return <section className="fomo-shield-shipment">
    <p className="eyebrow"><ShieldCheck size={16}/> {ar ? 'فيديو تجهيز خاص · ١٠ ثوانٍ' : 'Private 10-second packing video'}</p>
    <label>{ar ? 'آخر ٤ أرقام من IMEI / الرقم التسلسلي' : 'Last 4 IMEI / serial digits'}
      <input className="field" inputMode="numeric" maxLength={4} pattern="[0-9]{4}" value={imei} onChange={event => setImei(event.target.value.replace(/\D/g, '').slice(0, 4))}/>
    </label>
    <div className="actions">
      <button type="button" className={recording ? 'primary' : 'secondary'} disabled={busy} onClick={() => void record()}>
        {recording ? <Square size={16}/> : <Camera size={16}/>} {recording ? (ar ? `إيقاف · ${seconds}` : `Stop · ${seconds}s`) : (ar ? 'سجّل الآن' : 'Record now')}
      </button>
      <label className="secondary fomo-shield-upload"><Camera size={16}/>{ar ? 'ارفع فيديو' : 'Upload video'}
        <input type="file" accept="video/mp4,video/webm,video/quicktime" capture="environment" onChange={event => { const file = event.target.files?.[0]; if (file) { setClip(file); setMessage(''); } }}/>
      </label>
      <button type="button" className="primary" disabled={busy || recording || !clip || imei.length !== 4} onClick={() => void submit()}><CircleCheck size={16}/>{busy ? (ar ? 'جارٍ الفحص…' : 'Reviewing…') : (ar ? 'افحص وأصدر الرمز' : 'Review & issue code')}</button>
    </div>
    {clip && <small className="muted">{ar ? 'الفيديو جاهز · ' : 'Video ready · '}{(clip.size / 1_000_000).toFixed(1)} MB</small>}
    {message && <p className="muted" role="status">{message}</p>}
  </section>;
}

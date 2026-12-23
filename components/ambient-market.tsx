/opt/homebrew/Library/Homebrew/cmd/shellenv.sh: line 18: /bin/ps: Operation not permitted
'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CalendarClock, Camera, Coffee, MapPin, QrCode, RefreshCw, Share2, Split, Store } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from './site';
import { NearestVenueBanner } from './nearest-venue-banner';

type Venue={id:string;venue_code:string;name:string;category:string;city:string;radius_m:number;latitude:number;longitude:number};
type Habit={id:string;venue_id:string;kind:'coffee'|'barber'|'pharmacy';title:string;details:Record<string,string>;updated_at:string};
type Surplus={venue_id:string;venue_name:string;city:string;item_id:string;title:string;currency:'EGP'|'SAR';original_price_piasters:number;drop_price_piasters:number;quantity:number;starts_at:string;live_now:boolean};
type Split={id:string;share_code:string;share_piasters:number;currency:'EGP'|'SAR';participant_count:number};
type JoinedSplit={each_piasters:number;currency:'EGP'|'SAR';participants:number;participant_count:number};
type QRDetector={detect:(source:CanvasImageSource)=>Promise<Array<{rawValue:string}>>};
type QRDetectorConstructor=new(options?:{formats:string[]})=>QRDetector;

export function AmbientMarket(){
 const ar=useLocale()==='ar';
 const qrVideo=useRef<HTMLVideoElement>(null),qrStream=useRef<MediaStream|null>(null),qrFrame=useRef<number|null>(null),qrBusy=useRef(false);
 const [city,setCity]=useState('Cairo'),[venues,setVenues]=useState<Venue[]>([]),[progress,setProgress]=useState({venues:0,users:0});
 const [code,setCode]=useState(''),[splitCode,setSplitCode]=useState(''),[signedIn,setSignedIn]=useState(false),[busy,setBusy]=useState(false),[qrScanning,setQrScanning]=useState(false),[message,setMessage]=useState('');
 const [activeVenue,setActiveVenue]=useState(''),[habits,setHabits]=useState<Habit[]>([]),[kind,setKind]=useState<Habit['kind']>('coffee'),[habitTitle,setHabitTitle]=useState(''),[habitDetails,setHabitDetails]=useState('');
 const [appointmentAt,setAppointmentAt]=useState('');
 const [splitTotal,setSplitTotal]=useState(''),[splitPeople,setSplitPeople]=useState('2'),[currency,setCurrency]=useState<'EGP'|'SAR'>('EGP'),[split,setSplit]=useState<Split|null>(null);
 const [joinedSplit,setJoinedSplit]=useState<JoinedSplit|null>(null);
 const [surplus,setSurplus]=useState<Surplus[]>([]);
 const labels=useMemo(()=>({coffee:ar?'قهوة محفوظة':'Saved coffee',barber:ar?'موعد حلاقة':'Barber appointment',pharmacy:ar?'إعادة طلب صيدلية':'Pharmacy restock'}),[ar]);
 const load=useCallback(async()=>{
  const db=getSupabase();if(!db){setMessage(ar?'الخدمة غير متاحة الآن.':'Nearby offers are unavailable.');return;}
  setBusy(true);
  const [{data:{session}},{data,error}]=await Promise.all([
   db.auth.getSession(),db.from('ambient_venues').select('id,venue_code,name,category,city,radius_m,latitude,longitude').eq('active',true).ilike('city',city.trim()).order('name').limit(100)
  ]);
  setSignedIn(!!session);const list=(data||[]) as Venue[];
  if(error)setMessage(ar?'تعذر تحميل الأماكن.':'Could not load venues.');else setVenues(list);
  if(session){
   const saved=await db.from('ambient_habits').select('id,venue_id,kind,title,details,updated_at').eq('active',true).order('updated_at',{ascending:false}).limit(30);
   if(!saved.error)setHabits((saved.data||[]) as Habit[]);
  }
  const stats=await db.rpc('ambient_city_progress_v1',{p_city:city.trim()});
  if(!stats.error&&stats.data)setProgress({venues:Number(stats.data.venues)||0,users:Number(stats.data.users)||0});
  const drops=await db.rpc('ambient_surplus_feed_v1',{p_city:city.trim()});
  if(!drops.error)setSurplus((drops.data||[]) as Surplus[]);
  setBusy(false);
 },[ar,city]);
 useEffect(()=>{queueMicrotask(()=>void load());},[load]);
 useEffect(()=>{const db=getSupabase();if(!db)return;const {data:{subscription}}=db.auth.onAuthStateChange((_event,session)=>{setSignedIn(!!session);if(session)void load();});return()=>subscription.unsubscribe();},[load]);
 useEffect(()=>()=>{if(qrFrame.current!==null)cancelAnimationFrame(qrFrame.current);qrStream.current?.getTracks().forEach(track=>track.stop());},[]);
 useEffect(()=>{queueMicrotask(()=>{const params=new URLSearchParams(window.location.search),initial=params.get('code'),splitParam=params.get('split');if(initial&&/^[A-Z0-9]{12}$/i.test(initial))setCode(initial.toUpperCase());if(splitParam&&/^[A-Z0-9]{10}$/i.test(splitParam))setSplitCode(splitParam.toUpperCase());});},[]);
 async function completeCheckin(venue:Venue,latitude?:number,longitude?:number){
  const db=getSupabase();if(!db)return;
  if(!signedIn){setMessage(ar?'سجّل الدخول لتسجيل الحضور.':'Sign in to check in.');return;}
  setBusy(true);const result=latitude===undefined||longitude===undefined
   ?await db.rpc('ambient_qr_checkin_v1',{p_code:code.trim().toUpperCase()})
   :await db.rpc('ambient_checkin_v1',{p_venue:venue.id,p_lat:latitude,p_lng:longitude});
  if(result.error){setMessage(latitude===undefined?(ar?'الرمز غير صالح أو المكان غير متاح.':'That code is invalid or the venue is unavailable.'):(ar?'تعذر التحقق من وجودك قرب المكان. استخدم QR كبديل.':'You are outside this venue area. Use its QR code as a fallback.'));}
  else{setActiveVenue(venue.id);setMessage((ar?'تم تسجيل حضورك في ':'Checked in at ')+String(result.data?.venue||venue.name));}
  setBusy(false);await load();
 }
 function checkNearest(){
  if(!navigator.geolocation){setMessage(ar?'الموقع غير مدعوم؛ استخدم رمز QR.':'Location is unavailable; use the QR code.');return;}
  if(!signedIn){setMessage(ar?'سجّل الدخول لتسجيل الحضور.':'Sign in to check in.');return;}
  const db=getSupabase();if(!db){setMessage(ar?'الخدمة غير متاحة الآن.':'Nearby offers are unavailable.');return;}
  setBusy(true);navigator.geolocation.getCurrentPosition(position=>{
   void (async()=>{
    const {data,error}=await db.rpc('ambient_nearest_venue_v1',{p_lat:position.coords.latitude,p_lng:position.coords.longitude});
    const result=Array.isArray(data)?data[0] as (Venue&{distance_m:number})|undefined:undefined;
    if(error||!result){setMessage(ar?'تعذر العثور على مكان قريب. أدخل QR عند المتجر.':'No active venue was found. Use the venue QR code.');setBusy(false);return;}
    if(result.distance_m>result.radius_m){setMessage(ar?'لا يوجد متجر شريك ضمن نطاقه. امسح QR عند المتجر.':'No partner is inside its check-in radius. Scan the store QR instead.');setBusy(false);return;}
    const {distance_m:_distance,...venue}=result;void _distance;setCity(venue.city);setVenues(current=>current.some(item=>item.id===venue.id)?current:[venue,...current]);
    void completeCheckin(venue,position.coords.latitude,position.coords.longitude);
   })();
  },()=>{setMessage(ar?'لم يُمنح إذن الموقع. يمكنك إدخال رمز QR للمكان.':'Location permission was not granted. Enter the venue QR instead.');setBusy(false);},{enableHighAccuracy:false,timeout:10000,maximumAge:30000});
 }
 function checkVenue(venue:Venue){
  if(!navigator.geolocation){setMessage(ar?'الموقع غير مدعوم؛ استخدم QR.':'Location is unavailable; use QR.');return;}
  if(!signedIn){setMessage(ar?'سجّل الدخول لتسجيل الحضور.':'Sign in to check in.');return;}
  setBusy(true);navigator.geolocation.getCurrentPosition(position=>{
   void completeCheckin(venue,position.coords.latitude,position.coords.longitude);
  },()=>{setMessage(ar?'لم يُمنح إذن الموقع. استخدم رمز QR.':'Location permission was not granted. Use the venue QR.');setBusy(false);},{enableHighAccuracy:false,timeout:10000,maximumAge:30000});
 }
 async function qrCheckin(value=code){
  const db=getSupabase();if(!db||!signedIn){setMessage(ar?'سجّل الدخول أولاً.':'Sign in first.');return;}
  const normalized=value.trim().toUpperCase();
  if(!/^[A-Z0-9]{12}$/.test(normalized)){setMessage(ar?'أدخل رمز QR من ١٢ خانة.':'Enter a 12-character venue QR code.');return;}
  setBusy(true);const result=await db.rpc('ambient_qr_checkin_v1',{p_code:normalized});
  if(result.error)setMessage(ar?'الرمز غير صالح أو المكان غير متاح.':'That code is invalid or the venue is unavailable.');
  else{
   setCode(normalized);const known=venues.find(item=>item.venue_code===normalized);
   const venue=known|| (await db.from('ambient_venues').select('id,venue_code,name,category,city,radius_m,latitude,longitude').eq('venue_code',normalized).maybeSingle()).data as Venue|null;
   if(venue){setActiveVenue(venue.id);setCity(venue.city);}
   setMessage((ar?'تم تسجيل حضورك في ':'Checked in at ')+String(result.data?.venue||''));
  }
  setBusy(false);await load();
 }
 function stopQr(){if(qrFrame.current!==null)cancelAnimationFrame(qrFrame.current);qrFrame.current=null;qrStream.current?.getTracks().forEach(track=>track.stop());qrStream.current=null;if(qrVideo.current)qrVideo.current.srcObject=null;setQrScanning(false);}
 async function scanQr(){
  const Detector=(window as Window&{BarcodeDetector?:QRDetectorConstructor}).BarcodeDetector;
  if(!Detector||!navigator.mediaDevices?.getUserMedia){setMessage(ar?'مسح QR بالكاميرا غير مدعوم؛ أدخل الرمز يدوياً.':'Camera QR scanning is unsupported; enter the code manually.');return;}
  try{
   qrStream.current=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});setQrScanning(true);
   await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
   if(!qrVideo.current){stopQr();return;}qrVideo.current.srcObject=qrStream.current;await qrVideo.current.play();
   const detector=new Detector({formats:['qr_code']});
   const scan=async()=>{
    if(!qrVideo.current||!qrStream.current)return;
    if(!qrBusy.current&&qrVideo.current.readyState>=2){qrBusy.current=true;
     try{
      const result=await detector.detect(qrVideo.current),raw=result[0]?.rawValue;
      if(raw){let value=raw;try{value=new URL(raw).searchParams.get('code')||raw;}catch{}if(/^[A-Z0-9]{12}$/i.test(value)){qrBusy.current=false;stopQr();await qrCheckin(value);return;}}
     }catch{setMessage(ar?'تعذرت قراءة QR؛ أدخل الرمز يدوياً.':'Could not read QR. Enter the code manually.');stopQr();qrBusy.current=false;return;}
     qrBusy.current=false;
    }
    qrFrame.current=requestAnimationFrame(()=>void scan());
   };qrFrame.current=requestAnimationFrame(()=>void scan());
  }catch{stopQr();setMessage(ar?'تعذر فتح الكاميرا. تحقق من إذن المتصفح.':'Could not open the camera. Check browser permission.');}
 }
 async function saveHabit(){
  const db=getSupabase();if(!db)return;
  if(!signedIn){setMessage(ar?'سجّل الدخول لحفظ خدمتك اليومية.':'Sign in to save a daily service.');return;}
  if(!activeVenue){setMessage(ar?'تحقق من وجودك في متجر أولاً.':'Check in at a venue first.');return;}
  if(habitTitle.trim().length<2){setMessage(ar?'أدخل اسم الطلب المحفوظ.':'Add a name for this saved service.');return;}
  const date=appointmentAt?new Date(appointmentAt):null;
  if(kind==='barber'&&date&&(!Number.isFinite(date.valueOf())||date<=new Date()||date.getTime()>Date.now()+90*24*60*60*1000)){setMessage(ar?'اختر موعداً خلال التسعين يوماً القادمة.':'Choose an appointment in the next 90 days.');return;}
  setBusy(true);const result=await db.rpc('ambient_save_habit_v1',{p_venue:activeVenue,p_kind:kind,p_title:habitTitle.trim(),p_details:{note:habitDetails.trim(),...(date?{appointment_at:date.toISOString()}:{})}});
  if(result.error)setMessage(ar?'تعذر حفظ الخدمة.':'Could not save that service.');else{setMessage(ar?'حُفظت. استخدم الزر لإرسال طلبك للمكان.':'Saved. Tap once to send it to the venue.');setHabitTitle('');setHabitDetails('');setAppointmentAt('');await load();}
  setBusy(false);
 }
 async function repeatHabit(habit:Habit){
  const db=getSupabase();if(!db)return;
  if(!signedIn){setMessage(ar?'سجّل الدخول لإرسال الطلب.':'Sign in to send this request.');return;}
  setBusy(true);const result=await db.rpc('ambient_repeat_habit_v1',{p_habit:habit.id});
  setMessage(result.error?(ar?'تعذر إرسال الطلب.':'Could not send the request.'):(ar?'وصل طلبك للمكان.':'Your request is in the venue queue.'));
  setBusy(false);
 }
 async function createSplit(){
  const db=getSupabase(),venue=venues.find(item=>item.id===activeVenue),total=Number(splitTotal),people=Number(splitPeople);
  if(!db||!signedIn){setMessage(ar?'سجّل الدخول لتقسيم الفاتورة.':'Sign in to split a bill.');return;}
  if(!venue){setMessage(ar?'تحقق من وجودك في متجر أولاً.':'Check in at a venue first.');return;}
  if(!Number.isFinite(total)||total<1||!Number.isInteger(people)||people<2||people>20){setMessage(ar?'أدخل فاتورة وعدداً من ٢ إلى ٢٠.':'Enter a bill and 2–20 people.');return;}
  setBusy(true);const result=await db.rpc('ambient_create_split_bill_v1',{p_venue:venue.id,p_total_piasters:Math.round(total*100),p_currency:currency,p_participants:people});
  if(result.error)setMessage(ar?'تعذر إنشاء رابط التقسيم.':'Could not create the split link.');else{setSplit(result.data as Split);setMessage(ar?'الرابط جاهز للمشاركة. تتم التسوية عبر الدفع المعتاد.':'Invite link ready. Payment settlement stays in the existing checkout.');}
  setBusy(false);
 }
 async function shareSplit(){
  if(!split)return;const url=`${location.origin}/nearby?split=${encodeURIComponent(split.share_code)}`;
  try{if(navigator.share)await navigator.share({title:ar?'تقسيم فاتورة':'Split a bill',url});else await navigator.clipboard.writeText(url);}
  catch{setMessage(ar?'تعذرت المشاركة.':'Sharing was cancelled.');}
 }
 async function joinSplit(){
  const db=getSupabase();if(!db||!signedIn){setMessage(ar?'سجّل الدخول للانضمام.':'Sign in to join.');return;}
  setBusy(true);const result=await db.rpc('ambient_join_split_bill_v1',{p_code:splitCode.trim().toUpperCase()});
  if(result.error){setMessage(ar?'الرابط غير متاح.':'Split link is unavailable.');setJoinedSplit(null);}
  else{setJoinedSplit(result.data as JoinedSplit);setMessage(ar?'انضممت للتقسيم. أتم الدفع عبر صفحة المحفظة.':'Joined. Complete payment through the wallet checkout.');}setBusy(false);
 }
 async function requestSurplus(item:Surplus){
  const db=getSupabase();if(!db||!signedIn){setMessage(ar?'سجّل الدخول لطلب السعر المخفض.':'Sign in to request the drop price.');return;}
  if(!item.live_now){setMessage(ar?'يبدأ السعر المخفض الساعة ١٠:٣٠ مساءً.':'This drop starts at 10:30 PM local time.');return;}
  setBusy(true);const result=await db.rpc('ambient_request_surplus_v1',{p_item:item.item_id});
  setMessage(result.error?(ar?'تعذر إرسال طلب السعر؛ تحقق من توفر المخزون.':'Could not request this price. Check availability.'):(ar?'أُرسل طلب بالسعر المخفض؛ يؤكد المتجر التوفر والدفع قبل الاستلام.':'Price request sent. The store confirms stock and payment before pickup.'));
  setBusy(false);
 }
 const selected=venues.find(venue=>venue.id===activeVenue);
 return <main className="ambient-page">
  <header className="page-heading"><span className="merchant-icon"><MapPin size={22}/></span><div><p className="eyebrow">{ar?'عروض قريبة منك':'NEARBY OFFERS'}</p><h1>{ar?'عروض جنبك':'Around you'}</h1></div></header>
  <NearestVenueBanner/>
  <p className="muted">{ar?'اكتشف المقاهي والمطاعم والحلاقين والصيدليات. نستخدم GPS بإذنك أو رمز QR؛ المتصفحات لا تكشف معرّف شبكة Wi‑Fi للتطبيقات.':'Find cafes, restaurants, barbers, and pharmacies. Check in with GPS permission or a QR code; browsers do not expose Wi-Fi network identifiers to websites.'}</p>
  <section className="panel ambient-controls"><label>{ar?'المدينة':'City'}<input className="field" maxLength={80} value={city} onChange={e=>setCity(e.target.value)}/></label><div><strong>{progress.venues}/50</strong><span>{ar?'أماكن مشاركة':'venues'}</span><strong>{progress.users}/200</strong><span>{ar?'مستخدمون':'users'}</span></div><button className="primary" disabled={busy} onClick={checkNearest}><MapPin size={16}/>{ar?'اعثر على الأقرب':'Find nearest'}</button></section>
  <details className="panel ambient-qr"><summary><QrCode size={18}/>{ar?'استخدم رمز QR بدلاً من GPS':'Use a QR code instead'}</summary><div className="actions">{qrScanning?<button className="secondary" type="button" onClick={stopQr}>{ar?'إيقاف الكاميرا':'Stop camera'}</button>:<button className="secondary" type="button" disabled={busy} onClick={()=>void scanQr()}><Camera size={16}/>{ar?'امسح QR بالكاميرا':'Scan QR with camera'}</button>}<input className="field" dir="ltr" autoCapitalize="characters" maxLength={12} value={code} onChange={e=>setCode(e.target.value.toUpperCase())} placeholder="12 characters"/><button className="primary" disabled={busy||!code} onClick={()=>void qrCheckin()}>{ar?'تحقق':'Check in'}</button>{qrScanning&&<video ref={qrVideo} className="merchant-scan-preview" muted playsInline/>}</div></details>
  {message&&<p role="status" className="panel">{message}</p>}
  <section className="ambient-list"><div className="section-heading"><h2>{ar?'الأماكن المشاركة':'Participating venues'}</h2><button className="pill" disabled={busy} onClick={()=>void load()}><RefreshCw size={16}/>{ar?'تحديث':'Refresh'}</button></div>
   {!venues.length?<p className="panel">{ar?'لا توجد أماكن نشطة في هذه المدينة بعد.':'No active venues are listed in this city yet.'}</p>:venues.map(venue=><article className={'panel ambient-venue '+(venue.id===activeVenue?'ambient-active':'')} key={venue.id}><div><h3>{venue.name}</h3><p className="muted">{venue.category} · {venue.city} · {venue.radius_m} m</p></div><button className="secondary" disabled={busy||!signedIn||venue.id===activeVenue} onClick={()=>checkVenue(venue)}>{venue.id===activeVenue?(ar?'تم التحقق':'Checked in'):(ar?'تحقق من وجودي':'Check in nearby')}</button></article>)}
  </section>
  <section className="panel ambient-habits"><h2><Coffee size={19}/>{ar?'طلبك اليومي':'Your daily service'}</h2><p className="muted">{selected?selected.name:(ar?'اختر مكاناً بعد تسجيل الحضور':'Choose a venue after check-in')} · {ar?'إعادة الطلب ترسل طلباً للمكان ولا تخصم مبلغاً.':'Repeating sends a request to the venue; it does not charge you.'}</p>
   <div className="buyer-request-compose"><label>{ar?'نوع الخدمة':'Service'}<select className="field" value={kind} onChange={e=>setKind(e.target.value as Habit['kind'])}>{Object.entries(labels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><label>{ar?'الطلب أو النمط المحفوظ':'Saved order or style'}<input className="field" maxLength={100} value={habitTitle} onChange={e=>setHabitTitle(e.target.value)} placeholder={kind==='barber'?(ar?'قصة تدريجية مع قهوة':'Fade cut and coffee'):(ar?'قهوة بالحليب':'Latte with oat milk')}/></label><label>{ar?(kind==='barber'?'تفاصيل الحلاقة والمشروب':'تفاصيل مختصرة'):'Notes'}<input className="field" maxLength={180} value={habitDetails} onChange={e=>setHabitDetails(e.target.value)} placeholder={kind==='barber'?(ar?'درجة التدريج والمشروب المفضل':'Fade length and preferred drink'):''}/></label>{kind==='barber'&&<label>{ar?'موعد مفضل (اختياري)':'Preferred appointment (optional)'}<input className="field" type="datetime-local" value={appointmentAt} onChange={e=>setAppointmentAt(e.target.value)}/></label>}<button className="primary" disabled={busy||!activeVenue||!signedIn} onClick={()=>void saveHabit()}>{ar?'احفظ خدمتي':'Save service'}</button></div>
   {habits.map(habit=><article className="ambient-habit-row" key={habit.id}><div><strong>{habit.title}</strong><p className="muted">{labels[habit.kind]} · {venues.find(v=>v.id===habit.venue_id)?.name||''} {habit.details.note&&'· '+habit.details.note}</p></div><button className="primary" disabled={busy||!signedIn} onClick={()=>void repeatHabit(habit)}>{habit.kind==='barber'?<CalendarClock size={16}/>:<Coffee size={16}/>} {ar?'اطلبها الآن':'Repeat in one tap'}</button></article>)}
  </section>
  <section className="panel ambient-split"><h2><Split size={19}/>{ar?'قسّم الفاتورة':'Split a bill'}</h2><p className="muted">{ar?'أنشئ رابط دعوة؛ الدفع يُستكمل عبر صفحة الدفع الحالية.':'Create an invite link; each person completes payment through the existing checkout.'}</p><div className="ambient-split-form"><label>{ar?'إجمالي الفاتورة':'Bill total'}<input className="field" type="number" min="1" step="0.01" value={splitTotal} onChange={e=>setSplitTotal(e.target.value)}/></label><label>{ar?'عدد الأشخاص':'People'}<input className="field" type="number" min="2" max="20" value={splitPeople} onChange={e=>setSplitPeople(e.target.value)}/></label><label>{ar?'العملة':'Currency'}<select className="field" value={currency} onChange={e=>setCurrency(e.target.value as 'EGP'|'SAR')}><option>EGP</option><option>SAR</option></select></label><button className="primary" disabled={busy||!activeVenue} onClick={()=>void createSplit()}>{ar?'أنشئ رابط التقسيم':'Create split link'}</button></div>{split&&<div className="ambient-split-result"><strong>{(split.share_piasters/100).toFixed(2)} {split.currency} / {split.participant_count} {ar?'أشخاص':'people'}</strong><button className="secondary" onClick={()=>void shareSplit()}><Share2 size={16}/>{ar?'مشاركة الرابط':'Share invite'}</button></div>}{splitCode&&<div className="ambient-split-result"><code dir="ltr">{splitCode}</code><button className="pill" disabled={busy||!signedIn} onClick={()=>void joinSplit()}>{ar?'انضم إلى تقسيم':'Join a split bill'}</button></div>}{joinedSplit&&<p className="muted">{ar?'نصيبك: ':'Your share: '}{(joinedSplit.each_piasters/100).toFixed(2)} {joinedSplit.currency} · {joinedSplit.participants}/{joinedSplit.participant_count} {ar?'أشخاص':'people'}</p>}</section>
  <section className="panel ambient-surplus"><h2><Store size={19}/>{ar?'تصفية آخر الليل · خصم ٥٠٪':'Late-night surplus · 50% off'}</h2><p className="muted">{ar?'تبدأ يومياً عند ١٠:٣٠ مساءً حسب توقيت المدينة، ما دام المخزون متاحاً. يطلب الزبون السعر ويؤكد المتجر التوفر والدفع.':'Starts daily at 10:30 PM in the venue’s timezone while stock lasts. Customers request the price; the store confirms availability and payment.'}</p>{!surplus.length?<p className="muted">{ar?'لا توجد تصفيات مجدولة حالياً في هذه المدينة.':'No surplus drops are scheduled for this city yet.'}</p>:surplus.map(drop=><article className="ambient-surplus-row" key={drop.item_id}><div><strong>{drop.title}</strong><p className="muted">{drop.venue_name} · {drop.quantity} {ar?'متاح':'available'} · {drop.live_now?(ar?'مباشر الآن':'Live now'):(ar?'يبدأ':'Starts')} {new Date(drop.starts_at).toLocaleTimeString(ar?'ar-EG':'en-US',{hour:'numeric',minute:'2-digit'})}</p></div><div className="ambient-drop-price"><s>{(drop.original_price_piasters/100).toLocaleString(ar?'ar-EG':'en-US')} {drop.currency}</s><strong>{(drop.drop_price_piasters/100).toLocaleString(ar?'ar-EG':'en-US')} {drop.currency}</strong><button className="secondary" disabled={busy||!drop.live_now||!signedIn} onClick={()=>void requestSurplus(drop)}>{ar?'اطلب السعر':'Request drop price'}</button></div></article>)}</section>
 </main>;
}

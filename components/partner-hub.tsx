'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Apple, Bell, Copy, RefreshCw, Share2, Wallet, Zap } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from './site';
import { money } from '@/lib/market';
import { PartnerBrackets, PartnerRevenuePanel } from './partner-revenue-panel';
import { qrDataUrl } from '@/lib/venue-qr';

type Tier='certified'|'gold'|'diamond';
type Summary={referral_code:string;tier:Tier;valid_until:string;cash_piasters:number;credit_piasters:number;referrals:number};
type LedgerEntry={id:string;order_id:string;bucket:'cash'|'credit';amount_piasters:number;created_at:string;level?:number;expires_at:string|null;source:'partner'|'team'};
type TeamSummary={is_team_member:boolean;stores:number;active_stores:number;cash_piasters:number;credit_piasters:number};

function chaChing(){
 const AudioCtor=window.AudioContext;if(!AudioCtor)return;
 const context=new AudioCtor();
 for(const [index,frequency] of [1046.5,1568].entries()){
  const oscillator=context.createOscillator(),gain=context.createGain();
  oscillator.type='sine';oscillator.frequency.value=frequency;
  gain.gain.setValueAtTime(0.0001,context.currentTime+index*0.075);
  gain.gain.exponentialRampToValueAtTime(0.12,context.currentTime+index*0.075+0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001,context.currentTime+index*0.075+0.19);
  oscillator.connect(gain);gain.connect(context.destination);oscillator.start(context.currentTime+index*0.075);oscillator.stop(context.currentTime+index*0.075+0.2);
 }
 window.setTimeout(()=>void context.close(),500);
}

export function PartnerHub(){
 const locale=useLocale(),ar=locale==='ar';
 const [summary,setSummary]=useState<Summary|null>(null),[team,setTeam]=useState<TeamSummary|null>(null),[memberCode,setMemberCode]=useState('');
 const [convertedCash,setConvertedCash]=useState(0),[convertedCredits,setConvertedCredits]=useState(0);
 const [entries,setEntries]=useState<LedgerEntry[]>([]),[signedIn,setSignedIn]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const [soundEnabled,setSoundEnabled]=useState(false),sound=useRef(false),known=useRef(new Set<string>());
 useEffect(()=>{sound.current=soundEnabled;},[soundEnabled]);
 const refresh=useCallback(async()=>{
  const db=getSupabase();if(!db){setMessage(ar?'الخدمة غير متاحة الآن.':'Partner service is unavailable.');return;}
  const {data:{session}}=await db.auth.getSession();setSignedIn(!!session);
  if(!session){setSummary(null);setTeam(null);setEntries([]);return;}
  setBusy(true);
  try{
   const [partnerResult,teamResult,partnerLedger,teamLedger,member,conversions]=await Promise.all([
    db.rpc('partner_wallet_summary_v1'),db.rpc('field_team_wallet_summary_v1'),
    db.from('partner_wallet_ledger').select('id,order_id,bucket,amount_piasters,created_at,level,expires_at').eq('user_id',session.user.id).order('created_at',{ascending:false}).limit(12),
    db.from('field_team_commission_ledger').select('id,order_id,bucket,amount_piasters,created_at,expires_at').eq('rep_user_id',session.user.id).order('created_at',{ascending:false}).limit(12),
    db.from('field_team_members').select('member_code').eq('user_id',session.user.id).maybeSingle(),
    db.from('fomo_credit_conversions').select('cash_amount_piasters,credit_amount_piasters').eq('user_id',session.user.id).gt('expires_at',new Date().toISOString())
   ]);
   if(partnerResult.error){setMessage(ar?'تعذر تحميل المحفظة. تحقق من تطبيق ترحيلات قاعدة البيانات.':'Could not load the wallet. Check that database migrations are applied.');setSummary(null);}
   else setSummary(partnerResult.data as Summary);
   setTeam(teamResult.error?null:teamResult.data as TeamSummary|null);
   setMemberCode(member.error?'':String(member.data?.member_code||''));
   setConvertedCash(conversions.error?0:(conversions.data||[]).reduce((total,row)=>total+Number(row.cash_amount_piasters||0),0));
   setConvertedCredits(conversions.error?0:(conversions.data||[]).reduce((total,row)=>total+Number(row.credit_amount_piasters||0),0));
   const combined=[...(partnerLedger.error?[]:(partnerLedger.data||[]).map(row=>({...row,source:'partner' as const}))),
    ...(teamLedger.error?[]:(teamLedger.data||[]).map(row=>({...row,source:'team' as const})))].sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at)).slice(0,8) as LedgerEntry[];
   const newOnes=combined.filter(entry=>!known.current.has(entry.id));
   if(known.current.size&&sound.current&&newOnes.length)chaChing();
   for(const entry of combined)known.current.add(entry.id);
   setEntries(combined);setMessage('');
  }catch{setMessage(ar?'تعذر الاتصال.':'Could not connect.');}
  finally{setBusy(false);}
 },[ar]);
 useEffect(()=>{
  queueMicrotask(()=>void refresh());const db=getSupabase();if(!db)return;
  const {data:{subscription}}=db.auth.onAuthStateChange(()=>void refresh());
  const timer=window.setInterval(()=>void refresh(),20000);
  let channel:ReturnType<typeof db.channel>|null=null;
  void db.auth.getSession().then(({data})=>{const id=data.session?.user.id;if(!id)return;channel=db.channel('partner-earnings-'+id)
   .on('postgres_changes',{event:'INSERT',schema:'public',table:'partner_wallet_ledger',filter:'user_id=eq.'+id},()=>void refresh())
   .on('postgres_changes',{event:'INSERT',schema:'public',table:'field_team_commission_ledger',filter:'rep_user_id=eq.'+id},()=>void refresh()).subscribe();});
  return()=>{subscription.unsubscribe();clearInterval(timer);if(channel)void db.removeChannel(channel);};
 },[refresh]);
 const shareUrl=summary?`https://fomodeal.com/join?ref=${encodeURIComponent(summary.referral_code)}`:'';
 const mostaUrl=summary?`https://mosta.me/?ref=${encodeURIComponent(summary.referral_code)}`:'';
 const referralQr=shareUrl?qrDataUrl(shareUrl):'';
 async function share(){if(!shareUrl)return;try{if(navigator.share)await navigator.share({title:'فوموديل · موستا',text:ar?'ابدأ التسوق مع موستا أو افتح متجرك في فوموديل.':'Shop with Mosta or start a store on FomoDeal.',url:shareUrl});else await copy();}catch{setMessage(ar?'تعذرت المشاركة.':'Sharing was cancelled or unavailable.');}}
 async function copy(){if(!shareUrl)return;try{await navigator.clipboard.writeText(shareUrl);setMessage(ar?'تم نسخ رابط الإحالة.':'Referral link copied.');}catch{setMessage(ar?'تعذر النسخ.':'Could not copy the link.');}}
 async function copyMosta(){if(!mostaUrl)return;try{await navigator.clipboard.writeText(mostaUrl);setMessage(ar?'تم نسخ رابط موستا.':'Mosta link copied.');}catch{setMessage(ar?'تعذر النسخ.':'Could not copy the link.');}}
 function downloadReferralQr(){if(!referralQr)return;const link=document.createElement('a');link.href=referralQr;link.download='fomodeal-partner-qr.svg';document.body.append(link);link.click();link.remove();}
 const tierLabel=(tier:Tier)=>tier==='diamond'?(ar?'ماسي':'Diamond'):tier==='gold'?(ar?'ذهبي':'Gold'):(ar?'معتمد':'Certified');
 const bracketCount=summary?.referrals||0;
 const currentTier:Tier=bracketCount>30?'diamond':bracketCount>10?'gold':'certified';
 const contractDaysRemaining=summary?Math.max(0,Math.ceil((Date.parse(summary.valid_until)-Date.now())/(24*60*60*1000))):0;
 const rate=currentTier==='diamond'?30:currentTier==='gold'?22:15;
 const cash=(summary?.cash_piasters||0)+(team?.cash_piasters||0),credits=(summary?.credit_piasters||0)+(team?.credit_piasters||0);
 async function convertCash(){const db=getSupabase();if(!db)return;setBusy(true);const {data,error}=await db.rpc('convert_partner_cash_to_fomo_v1');if(error)setMessage(ar?'لا يوجد رصيد نقدي مؤهل للتحويل.':'No eligible cash balance is available to convert.');else{const result=data as {credit_awarded_piasters?:number};setMessage((ar?'تمت إضافة ':'Added ')+money(Number(result.credit_awarded_piasters||0),locale)+' إلى رصيد فوموديل.');await refresh();}setBusy(false);}
 const walletPassUrl=process.env.NEXT_PUBLIC_FOMODEAL_WALLET_PASS_URL;
 return <main className="partner-page">
  <header className="page-heading"><span className="merchant-icon"><Wallet size={22}/></span><div><p className="eyebrow">{ar?'شركاء فوموديل':'FOMODEAL PARTNERS'}</p><h1>{ar?'شارك واكسب مع فوموديل':'Share FomoDeal'}</h1></div></header>
  <p className="muted">{ar?'تُسجّل العمولات بعد الدفع والتسليم المؤكد. يُقسّم الاستحقاق ٥٠٪ نقداً و٥٠٪ رصيد فوموديل صالحاً ٦٠ يوماً.':'Commissions post after payment and verified handover, split 50% cash and 50% FomoDeal credits valid for 60 days.'}</p>
  <PartnerBrackets/>
  {signedIn&&<PartnerRevenuePanel referral={summary?.referral_code||''}/>}
  {!signedIn&&<section className="panel"><h2>{ar?'سجّل الدخول لعرض محفظتك':'Sign in to view your partner wallet'}</h2><Link className="primary" href="/account">{ar?'فتح الحساب':'Open account'}</Link></section>}
  {signedIn&&<>
   {summary&&<>
    <section className="panel partner-balance-grid">
     <article><span>{ar?'الرصيد النقدي':'Cash balance'}</span><strong>{money(Math.max(0,cash-convertedCash),locale)}</strong></article>
     <article><span>{ar?'رصيد فوموديل · صالح ٦٠ يوماً':'FomoDeal credits · 60 days'}</span><strong>{money(credits+convertedCredits,locale)}</strong></article>
     <article><span>{ar?'الإحالات':'Referrals'}</span><strong>{summary.referrals}</strong></article>
    </section>
    <section className="panel fomo-convert"><div><p className="eyebrow"><Zap size={16}/>{ar?'زيادة فورية ١٠٪':'Instant +10% bonus'}</p><p className="muted">{ar?'حوّل الرصيد النقدي المؤهل إلى رصيد فوموديل مغلق، صالح ٦٠ يوماً.':'Convert eligible cash to closed-loop FomoDeal credit, valid for 60 days.'}</p></div><button className="primary" disabled={busy||cash<=convertedCash} onClick={()=>void convertCash()}>{ar?'حوّل الآن':'Convert cash +10%'}</button></section>
    <section className="panel partner-share">
     <div><p className="eyebrow">{ar?'مستوى الشريك':'PARTNER TIER'}</p><h2>{tierLabel(currentTier)} · {rate}%</h2><p className="muted">{ar?'العقد':'Contract'} · {contractDaysRemaining>0?(ar?`نشط · متبقي ${new Intl.NumberFormat('ar-EG').format(contractDaysRemaining)} يوماً`:`Active · ${contractDaysRemaining} days remaining`):(ar?'انتهت المدة':'Expired')} · {ar?'صالح حتى':'valid until'} {new Date(summary.valid_until).toLocaleDateString(ar?'ar-EG':'en-US')}</p></div>
     <label>{ar?'رمز إحالتك':'Your referral code'}<input className="field" readOnly dir="ltr" value={summary.referral_code}/></label>
     <div className="actions"><button className="primary" onClick={()=>void share()}><Share2 size={17}/>{ar?'مشاركة رابط الانضمام':'Share join link'}</button><button className="secondary" onClick={()=>void copy()}><Copy size={17}/>{ar?'نسخ رابط الانضمام':'Copy join link'}</button><button className="secondary" onClick={()=>void copyMosta()}><Copy size={17}/>{ar?'نسخ رابط موستا':'Copy Mosta link'}</button></div>
     <div className="partner-referral-qr"><Image src={referralQr} width={160} height={160} alt={ar?'رمز QR لرابط الانضمام مع الإحالة':'Referral join QR code'} unoptimized/><strong>{ar?'شريك معتمد لدى فوموديل':'Verified FomoDeal partner'}</strong><small>{ar?`الإحالة صالحة حتى ${new Date(summary.valid_until).toLocaleDateString('ar-EG')}`:`Attribution valid until ${new Date(summary.valid_until).toLocaleDateString('en-US')}`}</small><button type="button" className="secondary" onClick={downloadReferralQr}><Copy size={15}/>{ar?'تنزيل QR':'Download QR'}</button></div>
    </section>
    <section className="panel partner-tier-grid" aria-label={ar?'مستويات العمولة':'Commission tiers'}>
     {([['certified',15],['gold',22],['diamond',30]] as const).map(([tier,value])=><article className={currentTier===tier?'active':''} key={tier}><strong>{tierLabel(tier)}</strong><span>{value}%</span></article>)}

    </section>
    {team?.is_team_member&&<section className="panel partner-team-card"><p className="eyebrow">{ar?'عمليات الفريق':'FIELD TEAM'}</p><h2>{team.active_stores} / {team.stores} {ar?'متجر مفعّل':'activated stores'}</h2>
     {memberCode&&<><p className="muted">{ar?'رابط تفعيل المتجر':'Store activation link'}</p><code dir="ltr">https://fomodeal.com/team/{memberCode}</code><Link className="pill" href={'/team/'+memberCode}>{ar?'فتح معالج التفعيل':'Open activation wizard'}</Link></>}
    </section>}
    <section className="panel partner-share">
     <div><h2>{ar?'بطاقة المحفظة':'Wallet pass'}</h2><p className="muted">{walletPassUrl?(ar?'أضف بطاقة الشريك إلى محفظتك.':'Add your partner card to a digital wallet.'):(ar?'إصدار بطاقات Apple وGoogle Wallet يحتاج تهيئة مُصدِر بطاقات.':'Apple and Google Wallet passes need a configured pass issuer.')}</p></div>
     {walletPassUrl?<a className="primary" href={walletPassUrl} target="_blank" rel="noreferrer"><Apple size={17}/>{ar?'أضف إلى Wallet':'Add to Wallet'}</a>:<button className="secondary" disabled aria-disabled="true"><Apple size={17}/>{ar?'غير مهيأة':'Not configured'}</button>}
    </section>
   </>}
   <section className="panel partner-earnings"><div className="section-heading"><h2>{ar?'الأرباح المباشرة':'Live earnings'}</h2><button className={soundEnabled?'primary':'secondary'} onClick={()=>setSoundEnabled(!soundEnabled)}><Bell size={16}/>{soundEnabled?(ar?'الصوت مفعّل':'Sound on'):(ar?'فعّل رنين Cha‑Ching':'Enable Cha‑Ching')}</button></div>
    {!entries.length?<p className="muted">{ar?'ستظهر الأرباح بعد اكتمال طلب مؤهل.':'Earnings appear after an eligible order is completed.'}</p>:entries.map(entry=><article className="partner-earning-row" key={entry.id}><div><strong>{entry.bucket==='cash'?(ar?'نقدي':'Cash'):(ar?'رصيد فوموديل':'FomoDeal credit')}</strong><small className="muted">{entry.source==='team'?(ar?'متجر من الفريق':'Field team store'):entry.level===2?(ar?'المستوى الثاني':'Tier 2'):(ar?'إحالة':'Referral')} · {new Date(entry.created_at).toLocaleString(ar?'ar-EG':'en-US')}</small></div><strong className="price">+{money(entry.amount_piasters,locale)}</strong></article>)}
   </section>
   <button className="secondary" disabled={busy} onClick={()=>void refresh()}><RefreshCw size={16}/>{ar?'تحديث المحفظة':'Refresh wallet'}</button>
  </>}
  {message&&<p className="panel" role="status">{message}</p>}
 </main>;
}

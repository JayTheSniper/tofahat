import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { TeamActivationWizard } from '@/components/team-activation';
import { serviceSupabase } from '@/lib/supabase-request';

export const metadata={title:'Store activation | FomoDeal',description:'Activate a merchant store with a verified field team member.'};

export default function Page({params}:{params:Promise<{member:string}>}){
 return <Suspense fallback={<main className="team-activation-page"><p role="status">Loading store activation…</p></main>}><Activation params={params}/></Suspense>;
}

async function Activation({params}:{params:Promise<{member:string}>}){
 const {member}=await params;
 const code=member.trim().toLowerCase();
 if(!/^[a-z0-9][a-z0-9._-]{2,31}$/.test(code))notFound();
 const db=serviceSupabase();
 if(!db)return <main className="team-activation-page"><p role="status">تعذر تحميل رابط الشريك حالياً.</p></main>;
 const {data,error}=await db.from('field_team_members').select('member_code,active').eq('member_code',code).maybeSingle();
 if(error||!data||data.active!==true)notFound();
 return <TeamActivationWizard memberCode={code}/>;
}

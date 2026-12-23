import { authenticatedSupabase } from '@/lib/supabase-request';
import { rows } from '@/lib/commerce-db';
import { providerCatalog } from '@/lib/providers/catalog';
export async function GET(request:Request) {
 const auth=await authenticatedSupabase(request);
 if(!auth)return Response.json({error:'Sign in required.'},{status:401});
 const admin=await auth.db.rpc('current_user_is_admin');
 if(admin.error||admin.data!==true)return Response.json({error:'Forbidden.'},{status:403});
 try{
  const [kpi]=await rows<{orders:string;paid:string;completed:string;gmv:string;shipping_hours:string|null}>(
   "select count(*)::text orders,count(*) filter(where payment_status='paid')::text paid,count(*) filter(where order_status='completed')::text completed,coalesce(sum(device_price_piasters) filter(where payment_status='paid'),0)::text gmv,avg(extract(epoch from (handover_recorded_at-created_at))/3600) filter(where handover_recorded_at is not null) as shipping_hours from public.orders");
  const billing=await rows<{provider:string;count:string}>("select provider,count(*)::text count from private.fomo_billing_sessions where status='paid' group by provider");
  return Response.json({providers:providerCatalog().map(p=>({...p,status:p.status==='configured'&&billing.some(b=>b.provider===p.id&&Number(b.count)>0)?'live_active':p.status})),
   kpi:{orders:Number(kpi.orders),paid:Number(kpi.paid),completed:Number(kpi.completed),gmv:Number(kpi.gmv),shippingHours:kpi.shipping_hours===null?null:Number(kpi.shipping_hours)}},
   {headers:{'Cache-Control':'no-store'}});
 }catch{return Response.json({error:'Provider metrics unavailable.'},{status:503});}
}

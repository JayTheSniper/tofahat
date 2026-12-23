import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import ffmpeg from '@ffmpeg-installer/ffmpeg';
import { serviceSupabase } from './supabase-request';
const execute=promisify(execFile);
export async function renderSilentReel(image:Buffer):Promise<Buffer> {
 const dir=await mkdtemp(join(tmpdir(),'fomo-reel-'));
 try{
  const input=join(dir,'product-image'),output=join(dir,'showcase.mp4');
  await writeFile(input,image);
  const filter="scale=900:1600:force_original_aspect_ratio=decrease,pad=900:1600:(ow-iw)/2:(oh-ih)/2:color=0x141414,zoompan=z='min(zoom+0.0015,1.15)':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=96:s=720x1280:fps=24,eq=brightness='0.012*sin(2*PI*t/4)':eval=frame,format=yuv420p";
  await execute(ffmpeg.path,['-hide_banner','-loglevel','error','-i',input,'-vf',filter,'-frames:v','96','-an',
   '-c:v','libx264','-threads','2','-preset','veryfast','-crf','25','-movflags','+faststart','-y',output],
   {timeout:45000,maxBuffer:1024*1024});
  return await readFile(output);
 }finally{await rm(dir,{recursive:true,force:true});}
}
export async function generateListingReel(listingId:string,ownerId:string) {
 const db=serviceSupabase();if(!db)throw new Error('Storage unavailable');
 const {data:listing,error}=await db.from('listings').select('id,image_url,video_url').eq('id',listingId).eq('owner_id',ownerId).maybeSingle();
 if(error||!listing)throw new Error('Listing unavailable');
 if(typeof listing.video_url==='string'&&listing.video_url)return listing.video_url;
 let path:string;
 try{
  const url=new URL(String(listing.image_url)),marker='/storage/v1/object/public/review-media/';
  const i=url.pathname.indexOf(marker);
  if(i<0||url.origin!==new URL(process.env.NEXT_PUBLIC_SUPABASE_URL||'').origin)throw new Error();
  path=decodeURIComponent(url.pathname.slice(i+marker.length));
 }catch{throw new Error('Product photo is not in listing storage');}
 const download=await db.storage.from('review-media').download(path);
 if(download.error||!download.data)throw new Error('Photo unavailable');
 const video=await renderSilentReel(Buffer.from(await download.data.arrayBuffer()));
 const target=ownerId+'/'+listingId+'.mp4';
 const uploaded=await db.storage.from('listing-videos').upload(target,video,{contentType:'video/mp4',upsert:true});
 if(uploaded.error)throw new Error('Video storage unavailable');
 const url=db.storage.from('listing-videos').getPublicUrl(target).data.publicUrl;
 const saved=await db.from('listings').update({video_url:url}).eq('id',listingId).eq('owner_id',ownerId);
 if(saved.error)throw new Error('Video could not be attached');
 return url;
}

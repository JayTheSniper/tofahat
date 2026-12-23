const CACHE='fomodeal-static-v1';
self.addEventListener('install',event=>{event.waitUntil(self.skipWaiting());});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  await self.clients.claim();
  const keys=await caches.keys();
  await Promise.all(keys.filter(key=>key.startsWith('fomodeal-static-')&&key!==CACHE).map(key=>caches.delete(key)));
 })());
});
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);
 // Cache immutable Next.js build assets only. Pages, APIs and live prices stay network-fresh.
 if(request.method!=='GET'||url.origin!==self.location.origin||!url.pathname.startsWith('/_next/static/'))return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE),cached=await cache.match(request);
  if(cached)return cached;
  const response=await fetch(request);
  if(response.ok)await cache.put(request,response.clone());
  return response;
 })());
});
self.addEventListener('push',event=>{
 let payload={title:'سوق جديد يهمك',body:'بدأ سوق يطابق اهتماماتك.',url:'/'};
 try{if(event.data)payload={...payload,...event.data.json()};}catch{}
 event.waitUntil(self.registration.showNotification(payload.title,{body:payload.body,icon:payload.icon||'/brand/fomodeal-bell.png',badge:'/brand/fomodeal-bell.png',tag:payload.tag||'fomodeal-market',renotify:false,data:{url:payload.url||'/'},vibrate:[80,40,120]}));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 const path=event.notification.data&&typeof event.notification.data.url==='string'?event.notification.data.url:'/';
 const target=new URL(path,self.location.origin).href;
 event.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(clients=>{
  const client=clients.find(item=>new URL(item.url).origin===self.location.origin);
  if(client){client.focus();if('navigate' in client)return client.navigate(target);return;}
  return self.clients.openWindow(target);
 }));
});

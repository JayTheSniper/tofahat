export function GET(){
 const now=Date.now();
 return Response.json({server_now:new Date(now).toISOString(),unix_ms:now},{headers:{'Cache-Control':'no-store, max-age=0','Date':new Date(now).toUTCString()}});
}

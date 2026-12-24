import type { MetadataRoute } from 'next';
export default function manifest(): MetadataRoute.Manifest {
  return {
    name:'FOMODEAL | فوموديل', short_name:'FOMODEAL', start_url:'/', display:'standalone',
    description:'السوق المحلي وعروض فومو كاش للبيع والشراء بسرعة وأمان.',
    background_color:'#0a0a0a', theme_color:'#ffed00', lang:'ar', dir:'rtl',
    icons:[
      {src:'/icon-192.png',sizes:'192x192',type:'image/png'},
      {src:'/icon-512.png',sizes:'512x512',type:'image/png'},
    ]
  };
}

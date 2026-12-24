import type { MetadataRoute } from 'next';
export default function manifest(): MetadataRoute.Manifest {
  return {
    name:'FOMODEAL | فوموديل', short_name:'FOMODEAL', start_url:'/', display:'standalone',
    description:'السوق المحلي وعروض فومو كاش للبيع والشراء بسرعة وأمان.',
    background_color:'#0a0a0a', theme_color:'#ffed00', lang:'ar', dir:'rtl',
    icons:[
      {src:'/brand/app-icon-yellow.png?v=6',sizes:'any',type:'image/png',purpose:'any'},
      {src:'/brand/app-icon-yellow.png?v=6',sizes:'any',type:'image/png',purpose:'maskable'},
    ]
  };
}

import type { MetadataRoute } from 'next';
export default function manifest(): MetadataRoute.Manifest {
  return {
    name:'سبوبة | SBOBA', short_name:'سبوبة', start_url:'/', display:'standalone',
    description:'سبوبة · أرخص صفقة في السوق بضمان الاستلام OTP ⚡',
    background_color:'#0a0a0a', theme_color:'#ffed00', lang:'ar', dir:'rtl',
    icons:[
      {src:'/brand/app-icon-yellow.png?v=6',sizes:'any',type:'image/png',purpose:'any'},
      {src:'/brand/app-icon-yellow.png?v=6',sizes:'any',type:'image/png',purpose:'maskable'},
    ]
  };
}

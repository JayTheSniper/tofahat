import type { MetadataRoute } from 'next';
export default function manifest(): MetadataRoute.Manifest {
  return {
    name:'Fomo Deal | فومو ديل', short_name:'Fomo Deal', start_url:'/', display:'standalone',
    background_color:'#ffffff', theme_color:'#ffffff', lang:'ar', dir:'rtl',
    icons:[
      {src:'/fomo-brand/app-icon.svg',sizes:'any',type:'image/svg+xml'}
    ]
  };
}

import type { MetadataRoute } from 'next';
export default function manifest(): MetadataRoute.Manifest {
  return {
    name:'FOMODEAL | فومو', short_name:'FOMODEAL', start_url:'/', display:'standalone',
    background_color:'#ffffff', theme_color:'#ffffff', lang:'ar', dir:'rtl',
    icons:[
      {src:'/fomo-brand/app-icon.svg',sizes:'any',type:'image/svg+xml'}
    ]
  };
}

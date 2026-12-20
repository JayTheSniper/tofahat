import type { MetadataRoute } from 'next';
export default function robots():MetadataRoute.Robots{return {rules:[{userAgent:'*',allow:['/','/deals/','/api/agent/live-auctions'],disallow:['/account','/wallet','/admin','/api/merchant/','/api/payments/']}],sitemap:'https://www.fomodeal.com/sitemap.xml',host:'https://www.fomodeal.com'};}

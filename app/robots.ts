import type { MetadataRoute } from 'next';
export default function robots():MetadataRoute.Robots{return {rules:[{userAgent:'*',allow:['/','/deals/','/api/agent/live-auctions'],disallow:['/account','/wallet','/admin','/api/merchant/','/api/payments/']}],sitemap:'https://sboba.com/sitemap.xml',host:'https://sboba.com'};}

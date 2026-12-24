export function SaleTagIcon({className='',size=28}:{className?:string;size?:number}){
 return <svg className={className} width={size} height={size} viewBox="0 0 56 56" role="img" aria-label="SALE" xmlns="http://www.w3.org/2000/svg">
  <g transform="rotate(-28 28 28)">
   <path d="M10 14.5a4.5 4.5 0 0 1 4.5-4.5H38l12 12v19.5a4.5 4.5 0 0 1-4.5 4.5h-31a4.5 4.5 0 0 1-4.5-4.5z" fill="#DC2626" stroke="#B91C1C" strokeWidth="1.5"/>
   <circle cx="18" cy="17" r="4.2" fill="#FFD600" stroke="#F5B700" strokeWidth="1.6"/>
   <text x="31" y="34" textAnchor="middle" fill="white" fontFamily="Arial,sans-serif" fontSize="10" fontWeight="900" letterSpacing=".4">SALE</text>
  </g>
 </svg>;
}

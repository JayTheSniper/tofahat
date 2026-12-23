import { providerNames, providerReady, paymobMethods } from './payments';
import { currencies } from '../monetization';
import { shippingReady } from './shipping';
export function providerCatalog() {
 const configured=(name:string)=>providerReady('paymob')&&currencies.some(c=>!!paymobMethods(c)[name.toLowerCase()]);
 return [
  ...providerNames.map(id => ({ id, category: 'payment', status: providerReady(id) ? 'configured' : 'pending' })),
  ...['valU','Sympl','Souhoola','Tabby','Tamara'].map(id=>({id,category:'bnpl',status:configured(id)?'configured':'integration_required'})),
  ...['InstaPay','Moyasar'].map(id => ({ id, category: 'payment', status: 'integration_required' })),
  ...['Bosta','OTO'].map(id=>({id,category:'shipping',status:shippingReady(id==='Bosta'?'bosta':'oto')?'configured':'pending'})),
  ...['Mylerz','SMSA','Aramex','Quiqup','DHL Express','FedEx'].map(id => ({ id, category: 'shipping', status: 'integration_required' }))
 ];
}

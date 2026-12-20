import type { Listing } from './market';
export const samples: Listing[] = [
  ['iPhone 16 Pro Max', 256, 56000, 'Cairo'],
  ['iPhone 16 Pro', 128, 47000, 'Giza'],
  ['iPhone 15 Pro Max', 256, 41500, 'Alexandria'],
  ['iPhone 15 Pro', 128, 35500, 'Cairo'],
  ['iPhone 15', 128, 29500, 'Giza'],
  ['iPhone 14 Pro', 256, 31000, 'Cairo'],
  ['iPhone 14', 128, 24000, 'Alexandria'],
  ['iPhone 13', 128, 19500, 'Mansoura'],
].map(([model, storage, price, city], i) => ({
  id: 'sample-' + i, title: model + ' · ' + storage + ' GB', model: String(model),
  city: String(city), condition: 'good', price_piasters: Number(price)*100,
  image_url: '', is_sample: true, seller_type: 'c2c'
}));

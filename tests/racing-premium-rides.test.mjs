import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {PREMIUM_RIDES,racingRideImage,canUsePremiumRide} from '../js/premium-racing-rides.js';
test('all thirteen premium racing art files are full-alpha 384px right-facing assets',()=>{
 const ids=['c31','c32','c33','c34','c35','c36','c37','c38','c39','c40','c41','c42','c43'],names=['판옥선','거북선','60년대 탱크','최신 탱크','미래 탱크','항공모함','구축함','F-14 톰캣','F-22 랩터','열기구','우주전함','우주전투기','로켓'];
 assert.deepEqual(PREMIUM_RIDES.map(x=>x.id),ids);
 assert.deepEqual(PREMIUM_RIDES.map(x=>x.name),names);
 for(const ride of PREMIUM_RIDES){
  const file=new URL('../racing-assets/premium/'+ride.id+'.png',import.meta.url);
  const bytes=readFileSync(file);
  assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  assert.equal(bytes.readUInt32BE(16),384);
  assert.equal(bytes.readUInt32BE(20),384);
  assert.equal(bytes[25],6,'transparent RGBA');
  assert.ok(statSync(file).size<250000);
  assert.match(racingRideImage(ride.sprite),new RegExp('/premium/'+ride.id+'\\.png'));
  assert.equal(ride.price,200,'approved school-bank currency price');
  assert.equal(ride.starter,false);
 }
});
test('legacy free 30 always accessible but premium 31-43 require bank entitlement',()=>{
 for(let n=1;n<=30;n++)assert.equal(canUsePremiumRide('guest-example',n,{}),true);
 for(let n=31;n<=43;n++){
  assert.equal(canUsePremiumRide('guest-example',n,{['c'+n]:true}),false);
  assert.equal(canUsePremiumRide('bank-50154',n,{}),false);
  assert.equal(canUsePremiumRide('bank-50154',n,{['c'+n]:true}),true);
 }
});
test('premium vehicles have authorized 200-unit purchase paths but still require bank catalog publication',()=>{
 const bank=readFileSync(new URL('../bank-finance-appscript/PurplekitSettlement.gs',import.meta.url),'utf8');
 const shop=readFileSync(new URL('../js/shop.js',import.meta.url),'utf8');
 for(const ride of PREMIUM_RIDES.slice(0,5)){
  assert.match(bank,new RegExp("\\['"+ride.id+"','"+ride.name+"',200\\]"));
 }
 assert.match(shop,/approvedItem\(local,category\)/);
 assert.match(shop,/approved.price===item.price/);
 assert.match(shop,/approvedItem\(car,'car'\)/);
 assert.match(shop,/fmt\(car.price\)\+' · 구매 준비 중'/);
 assert.match(bank,/function shopPublishCatalog\(\)/);
});

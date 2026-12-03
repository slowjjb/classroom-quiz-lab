import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {PREMIUM_RACING_CARS,RACING_TOTAL_CARS,RACING_FREE_CARS,canUseRacingCar,premiumCarId,ownsPremiumRacingCar} from '../js/racing-premium-cars.js';
import {STARTER_CARS} from '../js/shop-catalog-presets.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const expected=[['c31','판옥선'],['c32','거북선'],['c33','60년대 탱크'],['c34','최신 탱크'],['c35','미래 탱크']];

test('five right-facing transparent vehicle assets follow the 30 free original racing cars',()=>{
 assert.equal(STARTER_CARS.length,30);
 assert.ok(STARTER_CARS.every(c=>c.starter===true&&c.price===0));
 assert.equal(PREMIUM_RACING_CARS.length,5);
 assert.equal(RACING_FREE_CARS,30);assert.equal(RACING_TOTAL_CARS,35);
 for(const [id,name] of expected){
  const car=PREMIUM_RACING_CARS.find(c=>c.id===id);
  assert.ok(car&&car.name===name,id);
  assert.equal(car.sprite,Number(id.slice(1)));
  assert.equal(car.starter,false);
  assert.equal(car.price,null,'No unapproved student bank price');
  assert.ok(car.imageUrl.includes('/images/vehicles/'+id+'.png'));
  const buf=readFileSync(new URL('../images/vehicles/'+id+'.png',import.meta.url));
  assert.equal(buf.subarray(0,8).toString('hex'),'89504e470d0a1a0a',id);
  assert.equal(buf.readUInt32BE(16),384,id+' width');
  assert.equal(buf.readUInt32BE(20),384,id+' height');
  assert.equal(buf[25],6,id+' RGBA');
  assert.ok(statSync(new URL('../images/vehicles/'+id+'.png',import.meta.url)).size<230000,id+' optimized');
 }
});

test('premium vehicles remain locked unless specifically owned by verified bank UID',()=>{
 for(let i=1;i<=30;i++)assert.equal(canUseRacingCar(i,'guest-example',{}),true);
 const bank='bank-50154',guest='guest-example';
 assert.equal(premiumCarId(31),'c31');assert.equal(premiumCarId(35),'c35');
 assert.equal(premiumCarId(36),null);
 assert.equal(canUseRacingCar(31,bank,{}),false);
 assert.equal(canUseRacingCar(31,guest,{c31:true}),false);
 assert.equal(canUseRacingCar(31,bank,{c31:true}),true);
 assert.equal(ownsPremiumRacingCar(32,bank,{c31:true}),false);
 assert.equal(canUseRacingCar(35,bank,{c35:true}),true);
 assert.equal(canUseRacingCar(36,bank,{c36:true}),false);
});

test('store shows premium entries with no buy action until server pricing is approved',()=>{
 const src=read('js/shop.js'),garage=read('js/racing-student-garage.js');
 assert.match(src,/PREMIUM_RACING_CARS/);
 assert.match(src,/판매 가격 미정/);
 assert.match(src,/가격 확정 후 구매 가능/);
 assert.match(src,/action.disabled=true/);
 assert.match(garage,/ownedCars/);
 assert.match(garage,/canUseRacingCar\(i,uid,ownedCars\)/);
 assert.match(garage,/RACING_TOTAL_CARS/);
 assert.match(garage,/상점 구매 필요/);
});

test('Firebase rules require verified bank ownership for 31-35 and keep free 01-30',()=>{
 const rules=JSON.parse(read('database.rules.json')).rules;
 const request=rules.v6.carRequests['$code']['$uid'];
 assert.match(request['.validate'],/3\[1-5\]/);
 assert.match(request['.validate'],/v9\/shop\/owned/);
 assert.match(request['.validate'],/bankStudent/);
 assert.match(request['.validate'],/0\[1-9\]/);
 assert.match(request.carId['.validate'],/3\[0-5\]/);
});

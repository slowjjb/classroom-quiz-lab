import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {STARTER_CARS,BACKGROUND_PRESETS} from '../js/shop-catalog-presets.js';
import {PREMIUM_RIDES,canUsePremiumRide} from '../js/premium-racing-rides.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('all 30 existing Racing cars stay free and mirror lobby catalogue labels',()=>{
 const garage=read('js/racing-student-garage.js');
 const names=garage.match(/const NAMES=\[([^\]]+)\];/);
 assert.ok(names,'Racing lobby source list');
 const labels=[...names[1].matchAll(/'([^']+)'/g)].map(m=>m[1]);
 assert.equal(labels.length,30);
 assert.equal(STARTER_CARS.length,30);
 for(let i=0;i<30;i++){
  assert.equal(STARTER_CARS[i].name,labels[i]);
  assert.equal(STARTER_CARS[i].sprite,i+1);
  assert.equal(STARTER_CARS[i].price,0);
  assert.equal(STARTER_CARS[i].starter,true);
 }
});

test('original seven pastel colors stay flat while fourteen illustrated 300-unit products are added',()=>{
 assert.equal(BACKGROUND_PRESETS.length,JSON.parse(read('catalog.json')).items.filter(x=>x.category==='background').length);
 assert.equal(BACKGROUND_PRESETS.filter(p=>p.starter).length,1);
 assert.equal(BACKGROUND_PRESETS[0].id,'b00');
 assert.equal(BACKGROUND_PRESETS[0].price,0);
 assert.deepEqual(BACKGROUND_PRESETS.map(p=>p.id),JSON.parse(read('catalog.json')).items.filter(x=>x.category==='background').map(x=>x.id).sort());
 for(const item of BACKGROUND_PRESETS.slice(1,8)){
  assert.equal(item.price,100,item.id);
  assert.equal(item.starter,false);
  assert.equal(item.finish,'solid');
  assert.equal(item.pattern,null);
  assert.match(item.colors[0],/^#[A-F0-9]{6}$/);
  assert.equal(item.colors[0],item.colors[1],item.id+' must be a flat color, not a gradient');
 }
 for(const item of BACKGROUND_PRESETS.slice(8,22)){
  assert.equal(item.price,300);assert.equal(item.starter,false);
  assert.equal(item.finish,'illustration');assert.equal(item.pattern,null);
  assert.match(item.imageUrl,/^images\/backgrounds\/b(0[8-9]|1[0-9]|2[01])\.webp$/);
 }
 const code=read('js/shop.js');
 assert.match(code,/state.enabled&&registered/);
 assert.match(code,/기본 아이템은 무료/);
 assert.match(code,/상점 구매는 현재 비활성화/);
 assert.doesNotMatch(code,/v9\/shop\/equippedBackground/);
});

test('shop tabs and starter car visuals are separate from avatar equip/payment',()=>{
 const html=read('shop.html'),js=read('js/shop.js');
 for(const id of ['avatar','car','background'])assert.match(html,new RegExp('data-shop-category="'+id+'"'));
 assert.match(js,/STARTER_CARS/);
 assert.match(js,/BACKGROUND_PRESETS/);
 assert.match(js,/function carCard\(car\)/);
 assert.match(js,/function backgroundCard\(item\)/);
 assert.match(js,/action\.href='join\.html'/);
 assert.match(js,/state\.category==='car'\?\[\.\.\.STARTER_CARS,\.\.\.PREMIUM_RIDES\]/);
 assert.match(js,/\$\('shop-orders-panel'\)\.hidden=false/);
 assert.ok(js.includes('state.enabled?{avatarId:id,backgroundId:state.equipped.backgroundId'));
});

test('waiting area portraits increase while preserving teacher action/name layout',()=>{
 const css=read('waiting-avatar-size.css'),rooms=read('rooms.html'),join=read('join.html');
 assert.match(css,/grid-template-columns:84px minmax\(0,1fr\)/);
 assert.match(css,/width:84px/);
 assert.match(css,/transform:scale\(1\.12\)/);
 assert.match(css,/padding:3px 8px 3px 4px/);
 assert.match(css,/grid-template-columns:72px minmax\(0,1fr\)/);
 assert.ok(css.includes('grid-template-rows:minmax(0,1fr) auto auto minmax(0,1fr)'));
 assert.ok(css.includes('grid-template-areas:"avatar ." "avatar identity" "avatar action" "avatar ."'));
 assert.match(css,/align-content:stretch/);
 assert.match(css,/width:46px;height:46px/);
 assert.match(css,/#join-members \.student-item\.avatar-member/);
 assert.match(rooms,/waiting-avatar-size\.css\?v=631/);
 assert.match(join,/waiting-avatar-size\.css\?v=629/);
 assert.match(read('js/rooms.js'),/btn\.textContent='내보내기·이름 해제'/);
});

test('release is Build 639 and only authorized 200-unit car purchases are possible',()=>{
 const ver=JSON.parse(read('version.json'));
 assert.equal(ver.build,639);
 assert.equal(ver.version,'6.0.0-alpha.43');
 assert.match(read('shop.html'),/캐릭터·자동차·배경 상점/);
 assert.match(read('shop.html'),/js\/shop\.js\?v=bg640/);
 const shop=read('js/shop.js');
 assert.match(shop,/const newRef=push\(ref\(db,'v9\/shop\/requests\/'\+state\.uid\)\)/);
 assert.doesNotMatch(shop,/await set\(.*car\.id/);
 assert.doesNotMatch(shop,/await set\(.*item\.colors/);
});

test('five added rides face right, do not join the 30 free car grant and remain locked without ownership',()=>{
 assert.ok(PREMIUM_RIDES.length>=5);
 assert.deepEqual(PREMIUM_RIDES.slice(0,5).map(r=>r.id),['c31','c32','c33','c34','c35']);
 for(const ride of PREMIUM_RIDES.slice(0,5)){
  assert.equal(ride.starter,false);
  assert.equal(ride.price,200,'approved premium car price');
  assert.match(ride.imageUrl,/racing-assets\/premium\/c3[1-5]\.png/);
  assert.equal(canUsePremiumRide('guest-test',ride.sprite,{}),false);
  assert.equal(canUsePremiumRide('bank-50154',ride.sprite,{}),false);
  assert.equal(canUsePremiumRide('bank-50154',ride.sprite,{[ride.id]:true}),true);
 }
 for(let i=1;i<=30;i++)assert.equal(canUsePremiumRide('guest-test',i,{}),true);
 assert.match(read('js/shop.js'),/fmt\(car.price\)\+' · 구매 준비 중'/);
 assert.match(read('js/racing-student-garage.js'),/canUsePremiumRide\(uid,i,ownedPremium\)/);
});

test('premium ride purchase buttons match avatar primary purple while owned and inactive states stay muted',()=>{
 const shop=read('js/shop.js'),css=read('shop.css');
 const car=shop.slice(shop.indexOf('function carCard(car){'),shop.indexOf('function backgroundCard(item){'));
 assert.ok(car.length>0,'car renderer must exist');
 assert.match(car,/action\.disabled=!registered\|\|!state\.enabled\|\|pending\|\|!sufficient/);
 assert.match(car,/action\.className=action\.disabled\?'secondary':''/);
 assert.match(car,/action\.className='shop-action-link'/);
 assert.match(car,/shop-available/);
 assert.match(car,/shop-coming/);
 assert.match(css,/\.shop-item button\{[^}]*background:#6c42ce/);
 assert.match(css,/\.shop-item button\.secondary\{[^}]*background:#edf0ff/);
 assert.match(css,/\.shop-car-item \.shop-owned\.shop-available\{[^}]*background:#eee7ff/);
 assert.match(css,/\.shop-car-item \.shop-owned\.shop-coming\{[^}]*background:#f1f3f7/);
});

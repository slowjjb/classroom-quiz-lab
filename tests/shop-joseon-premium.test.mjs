import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {AVATARS,normalizeAvatarId,avatarImageUrl} from '../js/avatars.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

const premium=[['a21','포졸'],['a22','수문장'],['a23','양반'],['a24','왕'],['a25','중전'],['a26','궁녀'],['a27','조선 궁수'],['a28','조선 장수'],['a29','남자 아이돌'],['a30','여자 아이돌'],['a31','떡볶이 장군'],['a32','컵라면 마법사'],['a33','오답 마왕'],['a34','일본 장수'],['a35','일본 병사'],['a36','명나라 장군'],['a37','명나라 병사'],['a38','영국 근위병']];
test('18 premium sprites coexist with the 20 original free avatars',()=>{
 assert.equal(AVATARS.length,38);
 for(let n=1;n<=20;n++){
  const id='a'+String(n).padStart(2,'0');
  assert.ok(AVATARS.find(a=>a.id===id),id);
 }
 for(const [id,name] of premium){
  const item=AVATARS.find(a=>a.id===id);
  assert.equal(item.name,name);
  assert.equal(item.price,200);
  assert.equal(item.starter,false);
  assert.equal(normalizeAvatarId(id),id);
  assert.match(avatarImageUrl(id),new RegExp('/images/avatars/'+id+'\\.png'));
 }
 assert.equal(normalizeAvatarId('a39'),'a01');
 assert.match(read('js/join.js'),/AVATARS\.filter\(item=>item\.starter!==false\)/);
 assert.match(read('js/join.js'),/avatar\.id===id&&avatar\.starter!==false/);
});
test('all 18 premium full-body sprites are 256px transparent RGBA PNGs',()=>{
 for(const [id] of premium){
  const path=new URL('../images/avatars/'+id+'.png',import.meta.url);
  const img=readFileSync(path);
  assert.equal(img.subarray(0,8).toString('hex'),'89504e470d0a1a0a',id);
  assert.equal(img.readUInt32BE(16),256,id+' width');
  assert.equal(img.readUInt32BE(20),256,id+' height');
  assert.equal(img[25],6,id+' RGBA with alpha channel');
  assert.ok(statSync(path).size<250000,id+' file size budget');
 }
});
test('200-unit avatars cannot bypass server catalog and cannot be granted for free',()=>{
 const shop=read('js/shop.js');
 assert.match(shop,/const registered=premium&&state.catalog\[id\]\?\.category==='avatar'&&state.catalog\[id\]\?\.price===200/);
 assert.match(shop,/action.disabled=!premium\|\|!registered\|\|!state.enabled\|\|pending\|\|!sufficient/);
 assert.match(shop,/const isJoseon=\/\^a\(2\[1-9\]\|3\[0-8\]\)\$\/\.test\(id\)/);
 const server=read('bank-finance-appscript/PurplekitSettlement.gs');
 assert.match(server,/function shopPublishJoseonAvatars\(\)/);
 assert.match(server,/\['a21','포졸',200\]/);
 assert.match(server,/\['a26','궁녀',200\]/);
 assert.match(server,/if\(!\/\^a\(0\[1-9\]\|1\[0-9\]\|20\)\$\/\.test\(itemId\)\|\|price!==0\)continue/);
});
test('premium product IDs are accepted only by bank-authorized rules',()=>{
 const rules=JSON.parse(read('database.rules.json')).rules;
 assert.match(rules.v9.shop.requests['$uid']['$req'].itemId['.validate'],/a\(2\[1-9\]\|3\[0-8\]\)/);
 assert.match(rules.v9.shop.equipped['$uid'].avatarId['.validate'],/3\[0-8\]/);
 assert.match(rules.v2.rooms['$code'].members['$uid'].profile.avatarId['.validate'],/a\(2\[1-9\]\|3\[0-8\]\)/);
 assert.match(rules.v2.rooms['$code'].members['$uid'].profile.avatarId['.validate'],/v9\/shop\/owned/);
});

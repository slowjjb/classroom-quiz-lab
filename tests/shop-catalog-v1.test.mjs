import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
import {AVATARS,avatarImageUrl,normalizeAvatarId} from '../js/avatars.js';
import {STARTER_CARS,BACKGROUND_PRESETS} from '../js/shop-catalog-presets.js';
import {PREMIUM_RIDES} from '../js/premium-racing-rides.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const official=JSON.parse(read('catalog.json'));
const animatedIds=['a39','a40','a41','a42','a43'];
const fantasyIds=['a44','a45','a46','a47'];
const wuxiaIds=['a48','a49','a50','a51'];
const wuxiaNames=['패천도객','비취검희','금강무승','자운금희'];
const wuxiaBgIds=['b22','b23','b24','b25','b26','b27'];
const westernBgIds=['b28','b29','b30','b31','b32','b33'];
const preWesternBg={schemaVersion:1,items:official.items.filter(x=>!westernBgIds.includes(x.id))};
const preWuxiaBg={schemaVersion:1,items:preWesternBg.items.filter(x=>!wuxiaBgIds.includes(x.id))};
const source=read('bank-finance-appscript/PurplekitSettlement.gs');
const baselineCtx=createContext({CFG:{SSID:'mock'}});runInContext(source,baselineCtx);
const baselineIds=new Set(Object.keys(baselineCtx.shopCatalog_()));
const baseline={schemaVersion:1,items:official.items.filter(x=>baselineIds.has(x.id)||(x.category==='car'&&x.starter))};
test('official catalog matches generated browser data and asset paths',()=>{
 const browser=[...AVATARS.map(x=>({...x,category:'avatar',starter:x.starter!==false,price:x.price??0})),...BACKGROUND_PRESETS.map(x=>({...x,category:'background'})),...STARTER_CARS.map(x=>({...x,category:'car'})),...PREMIUM_RIDES.map(x=>({...x,category:'car'}))];
 assert.equal(browser.length,official.items.length);
 for(const x of official.items){
  const b=browser.find(y=>y.id===x.id);assert.ok(b,x.id);
  for(const key of ['name','category','price','starter','sprite','kind','finish','pattern'])assert.equal(b[key],x[key],x.id+' '+key);
  if(x.colors)assert.deepEqual(b.colors,x.colors);
  if(x.imageUrl)assert.ok(existsSync(new URL('../'+x.imageUrl,import.meta.url)),x.id);
 }
});
function fixture(doc=baseline){
 const ctx=createContext({CFG:{SSID:'mock'},LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},UrlFetchApp:{fetch(url){assert.equal(url,'https://raw.githubusercontent.com/slowjjb/classroom-quiz-lab/main/catalog.json');return {getResponseCode:()=>200,getContentText:()=>JSON.stringify(doc)};}},console:{log(){}}});
 runInContext(source,ctx);
 const current=ctx.shopCatalog_(),writes=[];
 ctx.shopTxSheet_=()=>({});ctx.shopOwnSheet_=()=>({});ctx.shopReceiptSheet_=()=>({});ctx.shopAccount_=()=>({role:'MASTER',status:'ACTIVE'});
 ctx.shopDb_=(path,method,value)=>{assert.equal(path,'v9/shop/catalog');if(method==='get')return current;if(method==='patch'){writes.push(value);Object.assign(current,value);return value;}throw Error('unexpected write');};
 return {ctx,current,writes};
}
test('check is read-only; publish appends future paid items once without changing old records',()=>{
 const doc=JSON.parse(JSON.stringify(baseline));
 doc.items.push({id:'a99',name:'future avatar',category:'avatar',starter:false,price:450},{id:'b99',name:'future bg',category:'background',starter:false,price:350},{id:'c99',name:'future ride',category:'car',starter:false,sprite:99,price:400});
 const {ctx,current,writes}=fixture(doc),old=JSON.stringify(current);
 assert.equal(ctx.shopCheckCatalog().newItems.length,3);assert.equal(writes.length,0);assert.equal(JSON.stringify(current),old);
 assert.equal(ctx.shopPublishCatalog().newItems.length,3);assert.equal(writes.length,1);assert.equal(current.a99.price,450);assert.equal(current.b99.price,350);assert.equal(current.c99.price,400);
 assert.equal(ctx.shopPublishCatalog().newItems.length,0);assert.equal(writes.length,1);
});
test('malformed, missing or changed old stock and unsafe new prices stop before any write',()=>{
 for(const mutate of [d=>d.items[0].price=100,d=>d.items.splice(0,1),d=>d.items.push({...d.items[0]}),d=>d.items.push({id:'b99',name:'bad',category:'background',price:5001,starter:false})]){
  const d=JSON.parse(JSON.stringify(baseline));mutate(d);const {ctx,writes}=fixture(d);assert.throws(()=>ctx.shopPublishCatalog());assert.equal(writes.length,0);
 }
 const {ctx,current,writes}=fixture();current.a21.price=1;assert.throws(()=>ctx.shopPublishCatalog());assert.equal(writes.length,0);
});

test('December rides c36-c43 append exactly eight 200-unit products without modifying earlier catalog',()=>{
 const {ctx,current,writes}=fixture({schemaVersion:1,items:official.items.filter(x=>![...animatedIds,...fantasyIds,...wuxiaIds,...wuxiaBgIds,...westernBgIds].includes(x.id))});
 const ids=Array.from({length:8},(_,i)=>'c'+(36+i));
 const old=JSON.stringify(current);
 assert.equal(Object.keys(current).length,65);
 assert.equal(ctx.shopCheckCatalog().newItems.length,8);
 assert.equal(writes.length,0);
 assert.equal(JSON.stringify(current),old);
 assert.equal(ctx.shopPublishCatalog().newItems.length,8);
 assert.equal(writes.length,1);
 assert.deepEqual(Object.keys(writes[0]).sort(),ids);
 for(const id of ids)assert.equal(current[id].price,200);
 assert.equal(Object.keys(current).length,73);
 assert.equal(JSON.stringify(Object.fromEntries(Object.entries(current).filter(([id])=>!ids.includes(id)))),old);
 assert.equal(ctx.shopPublishCatalog().newItems.length,0);
 assert.equal(writes.length,1);
});

test('five elemental GIF avatars resolve to their own 256px animation, not PNG or defaults',()=>{
 for(const id of animatedIds){
  const item=official.items.find(x=>x.id===id), avatar=AVATARS.find(x=>x.id===id);
  assert.equal(avatar.price,500);assert.equal(avatar.starter,false);
  assert.equal(item.imageUrl,avatar.imageUrl);
  assert.equal(normalizeAvatarId(id),id);
  assert.match(avatarImageUrl(id),new RegExp('/images/avatars/'+id+'\\.gif[?]'));
  const bytes=readFileSync(new URL('../'+item.imageUrl,import.meta.url));
  assert.equal(bytes.subarray(0,6).toString(),'GIF89a');
  assert.equal(bytes.readUInt16LE(6),256);assert.equal(bytes.readUInt16LE(8),256);
  assert.ok(bytes.length<320000);
 }
 assert.match(avatarImageUrl('a01'),/a01\.png[?]/);
 assert.match(avatarImageUrl('unknown'),/a01\.png[?]/);
});
test('five elemental GIF products append at 500 units, leaving existing catalog unchanged',()=>{
 const {ctx,current,writes}=fixture({schemaVersion:1,items:official.items.filter(x=>![...fantasyIds,...wuxiaIds,...wuxiaBgIds,...westernBgIds].includes(x.id))});
 for(const item of official.items.filter(x=>/^c(3[6-9]|4[0-3])$/.test(x.id))){
  const {id,name,category,price,starter}=item;
  current[id]={id,name,category,price,starter};
 }
 const old=JSON.stringify(current);
 assert.equal(ctx.shopCheckCatalog().newItems.length,5);
 assert.equal(writes.length,0);assert.equal(JSON.stringify(current),old);
 assert.equal(ctx.shopPublishCatalog().newItems.length,5);
 assert.deepEqual(Object.keys(writes[0]).sort(),animatedIds);
 for(const id of animatedIds)assert.equal(current[id].price,500);
 assert.equal(JSON.stringify(Object.fromEntries(Object.entries(current).filter(([id])=>!animatedIds.includes(id)))),old);
 assert.equal(ctx.shopPublishCatalog().newItems.length,0);assert.equal(writes.length,1);
});

test('four fantasy GIF avatars have distinct paid IDs and 256px animated assets',()=>{
 for(const id of fantasyIds){
  const item=official.items.find(x=>x.id===id),avatar=AVATARS.find(x=>x.id===id);
  assert.equal(item.price,500);assert.equal(item.starter,false);assert.equal(avatar.price,500);
  assert.equal(avatar.imageUrl,item.imageUrl);assert.equal(normalizeAvatarId(id),id);
  assert.match(avatarImageUrl(id),new RegExp('/images/avatars/'+id+'\\.gif[?]'));
  const bytes=readFileSync(new URL('../'+item.imageUrl,import.meta.url));
  assert.equal(bytes.subarray(0,6).toString(),'GIF89a');
  assert.equal(bytes.readUInt16LE(6),256);assert.equal(bytes.readUInt16LE(8),256);
  assert.ok(bytes.length<320000);
 }
});
test('fantasy GIF products append exactly four 500-unit items, preserving existing catalog',()=>{
 const {ctx,current,writes}=fixture({schemaVersion:1,items:preWuxiaBg.items.filter(x=>!wuxiaIds.includes(x.id))});
 for(const item of official.items.filter(x=>animatedIds.includes(x.id)||/^c(3[6-9]|4[0-3])$/.test(x.id))){
  const {id,name,category,price,starter}=item;
  current[id]={id,name,category,price,starter};
 }
 const old=JSON.stringify(current);
 assert.deepEqual(Array.from(ctx.shopCheckCatalog().newItems,x=>typeof x==='string'?x:x.id).sort(),fantasyIds);
 assert.equal(writes.length,0);
 assert.equal(ctx.shopPublishCatalog().newItems.length,4);
 assert.deepEqual(Object.keys(writes[0]).sort(),fantasyIds);
 for(const id of fantasyIds)assert.equal(current[id].price,500);
 assert.equal(JSON.stringify(Object.fromEntries(Object.entries(current).filter(([id])=>!fantasyIds.includes(id)))),old);
 assert.equal(ctx.shopPublishCatalog().newItems.length,0);assert.equal(writes.length,1);
});

test('four wuxia GIF avatars use approved names, prices and 256px assets',()=>{
 for(const [i,id] of wuxiaIds.entries()){
  const item=official.items.find(x=>x.id===id),avatar=AVATARS.find(x=>x.id===id);
  assert.equal(item.name,wuxiaNames[i]);assert.equal(avatar.name,item.name);
  assert.equal(item.price,500);assert.equal(item.starter,false);assert.equal(avatar.price,500);
  assert.equal(avatar.imageUrl,item.imageUrl);assert.equal(normalizeAvatarId(id),id);
  assert.match(avatarImageUrl(id),new RegExp('/images/avatars/'+id+'\\.gif[?]'));
  const bytes=readFileSync(new URL('../'+item.imageUrl,import.meta.url));
  assert.equal(bytes.subarray(0,6).toString(),'GIF89a');
  assert.equal(bytes.readUInt16LE(6),256);assert.equal(bytes.readUInt16LE(8),256);
  assert.ok(bytes.length<320000);
 }
});
test('wuxia GIF products append exactly four items with no old catalog or payment changes',()=>{
 const {ctx,current,writes}=fixture(preWuxiaBg);
 for(const item of preWuxiaBg.items.filter(x=>!(x.category==='car'&&x.starter)&&!wuxiaIds.includes(x.id))){
  const {id,name,category,price,starter}=item;
  if(!current[id])current[id]={id,name,category,price,starter};
 }
 const old=JSON.stringify(current);
 assert.equal(Object.keys(current).length,82);
 const check=ctx.shopCheckCatalog();
 assert.deepEqual(Array.from(check.newItems,x=>typeof x==='string'?x:x.id).sort(),wuxiaIds);
 assert.equal(check.paymentsStateUnchanged,true);
 assert.equal(writes.length,0);assert.equal(JSON.stringify(current),old);
 const publish=ctx.shopPublishCatalog();
 assert.equal(publish.newItems.length,4);assert.equal(publish.existingStockPreserved,true);
 assert.deepEqual(Object.keys(writes[0]).sort(),wuxiaIds);
 for(const id of wuxiaIds)assert.equal(current[id].price,500);
 assert.equal(Object.keys(current).length,86);
 assert.equal(JSON.stringify(Object.fromEntries(Object.entries(current).filter(([id])=>!wuxiaIds.includes(id)))),old);
 assert.equal(ctx.shopPublishCatalog().newItems.length,0);assert.equal(writes.length,1);
});

for(const pendingAvatars of [true,false])test('wuxia backgrounds publish '+(pendingAvatars?'together with four pending avatars':'after avatars already published')+' without changing existing stock',()=>{
 const ids=pendingAvatars?[...wuxiaIds,...wuxiaBgIds]:wuxiaBgIds;
 const {ctx,current,writes}=fixture(preWesternBg);
 for(const item of preWesternBg.items.filter(x=>!(x.category==='car'&&x.starter)&&!ids.includes(x.id))){
  const {id,name,category,price,starter}=item;
  if(!current[id])current[id]={id,name,category,price,starter};
 }
 const old=JSON.stringify(current);
 assert.equal(Object.keys(current).length,pendingAvatars?82:86);
 const check=ctx.shopCheckCatalog();
 assert.deepEqual(Array.from(check.newItems,x=>typeof x==='string'?x:x.id).sort(),ids);
 assert.equal(check.paymentsStateUnchanged,true);
 assert.equal(writes.length,0);assert.equal(JSON.stringify(current),old);
 const publish=ctx.shopPublishCatalog();
 assert.equal(publish.newItems.length,ids.length);assert.equal(publish.existingStockPreserved,true);
 assert.deepEqual(Object.keys(writes[0]).sort(),ids);
 for(const id of wuxiaBgIds)assert.equal(current[id].price,300);
 for(const id of wuxiaIds)assert.equal(current[id].price,500);
 assert.equal(Object.keys(current).length,92);
 assert.equal(JSON.stringify(Object.fromEntries(Object.entries(current).filter(([id])=>!ids.includes(id)))),old);
 assert.equal(ctx.shopPublishCatalog().newItems.length,0);assert.equal(writes.length,1);
});

test('common GIF preview bounds cover all animated catalog assets and are tied to exact source bytes',async()=>{
 const {SHOP_AVATAR_BOUNDS}=await import('../js/shop-avatar-bounds.js');
 const {createHash}=await import('node:crypto');
 const gifs=official.items.filter(x=>x.category==='avatar'&&x.imageUrl.endsWith('.gif'));
 assert.deepEqual(Object.keys(SHOP_AVATAR_BOUNDS).sort(),gifs.map(x=>x.id).sort());
 for(const item of gifs){
  const {size,bounds:[x0,y0,x1,y1],sha256}=SHOP_AVATAR_BOUNDS[item.id];
  const bytes=readFileSync(new URL('../'+item.imageUrl,import.meta.url));
  assert.equal(size,bytes.readUInt16LE(6));assert.equal(size,bytes.readUInt16LE(8));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),sha256,item.id+' regenerate bounds');
  assert.ok(x0>=0&&x0<x1&&x1<=size&&y0>=0&&y0<y1&&y1<=size);
  // Every relevant surface: tight rankings, responsive student/teacher
  // lobby, own preview, chooser, result podium and the wide shop stage.
  for(const [w,h,pad] of [[36,36,2],[40,40,2],[50,42,2],[60,42,2],[70,46,2],[56,56,2],[72,72,2],[84,84,2],[54,54,2],[76,76,2],[90,80,4],[164,126,4],...[105,125,160,205,240,300].map(w=>[w,120,6])]){
   const scale=Math.min((w-2*pad)/(x1-x0),(h-2*pad)/(y1-y0));
   const originX=w/2-(x0+x1)/2*scale,originY=h/2-(y0+y1)/2*scale;
   assert.ok(originX+x0*scale>=pad-.01&&originX+x1*scale<=w-pad+.01);
   assert.ok(originY+y0*scale>=pad-.01&&originY+y1*scale<=h-pad+.01);
   if(w===70&&h===46&&['a50','a51'].includes(item.id))assert.ok(scale*size/46>1.45);
  }
 }
 assert.match(read('js/avatars.js'),/avatar-pixel--fit/);
 assert.match(read('avatars.css'),/\.avatar-pixel--fit>\.avatar-fit-art/);
 assert.match(read('shop.css'),/\.shop-image \.avatar-pixel--fit/);
 assert.match(read('waiting-avatar-size.css'),/width:min\(70px,42%\)/);
 // Verify the shared factory keeps the existing layout class and original
 // image URL, uses one inner image (no canvas or frame-dependent resizing),
 // and leaves static PNGs as the original img element.
 const {createAvatarImage}=await import('../js/avatars.js');
 const oldDoc=globalThis.document;
 const createElement=tag=>({tag,children:[],attrs:{},style:{values:{},setProperty(k,v){this.values[k]=v}},setAttribute(k,v){this.attrs[k]=v},append(...children){this.children.push(...children)}});
 try{
  globalThis.document={createElement};
  for(const item of gifs){
   const view=createAvatarImage(item.id,{size:'md',decorative:true});
   assert.equal(view.tag,'span');assert.equal(view.className,'avatar-pixel avatar-pixel--md avatar-pixel--fit');
   assert.equal(view.attrs['aria-hidden'],'true');assert.equal(view.children.length,1);
   const art=view.children[0];assert.equal(art.tag,'img');assert.equal(art.className,'avatar-fit-art');assert.equal(art.alt,'');assert.equal(art.src,avatarImageUrl(item.id));
   assert.equal(Object.keys(view.style.values).length,4);
  }
  const staticAvatar=createAvatarImage('a01',{size:'lg'});
  assert.equal(staticAvatar.tag,'img');assert.equal(staticAvatar.className,'avatar-pixel avatar-pixel--lg');
 }finally{if(oldDoc===undefined)delete globalThis.document;else globalThis.document=oldDoc;}
});

for(const pending of [[],wuxiaBgIds,[...wuxiaIds,...wuxiaBgIds]])test('western backgrounds append safely with '+pending.length+' earlier pending items',()=>{
 const ids=[...pending,...westernBgIds].sort(),{ctx,current,writes}=fixture(official);
 for(const item of official.items.filter(x=>!(x.category==='car'&&x.starter)&&!ids.includes(x.id))){
  const {id,name,category,price,starter}=item;
  if(!current[id])current[id]={id,name,category,price,starter};
 }
 const old=JSON.stringify(current);
 assert.equal(Object.keys(current).length,92-pending.length);
 const check=ctx.shopCheckCatalog();
 assert.deepEqual(Array.from(check.newItems,x=>typeof x==='string'?x:x.id).sort(),ids);
 assert.equal(check.totalCatalogItems,98);assert.equal(check.paymentsStateUnchanged,true);
 assert.equal(writes.length,0);assert.equal(JSON.stringify(current),old);
 const publish=ctx.shopPublishCatalog();
 assert.equal(publish.newItems.length,ids.length);assert.equal(publish.existingStockPreserved,true);
 assert.deepEqual(Object.keys(writes[0]).sort(),ids);
 for(const id of westernBgIds)assert.equal(current[id].price,300);
 assert.equal(Object.keys(current).length,98);
 assert.equal(JSON.stringify(Object.fromEntries(Object.entries(current).filter(([id])=>!ids.includes(id)))),old);
 assert.equal(ctx.shopPublishCatalog().newItems.length,0);assert.equal(writes.length,1);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
import {AVATARS} from '../js/avatars.js';
import {STARTER_CARS,BACKGROUND_PRESETS} from '../js/shop-catalog-presets.js';
import {PREMIUM_RIDES} from '../js/premium-racing-rides.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const official=JSON.parse(read('catalog.json'));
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
 const {ctx,current,writes}=fixture(official);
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

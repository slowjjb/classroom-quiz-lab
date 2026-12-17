import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
import {BACKGROUND_PRESETS,applyCardBackground,validBackgroundId} from '../js/shop-catalog-presets.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const ids=['b08','b09','b10','b11','b12'];
test('five 300-unit illustrated backgrounds have existing wide WebP files and trusted URLs',()=>{
 assert.equal(BACKGROUND_PRESETS.length,22);
 for(const id of ids){
  const bg=BACKGROUND_PRESETS.find(item=>item.id===id);
  assert.ok(bg,id);
  assert.equal(bg.price,300);
  assert.equal(bg.starter,false);
  assert.equal(bg.finish,'illustration');
  assert.equal(bg.imageUrl,'images/backgrounds/'+id+'.webp');
  const file=readFileSync(new URL('../'+bg.imageUrl,import.meta.url));
  assert.equal(file.toString('ascii',0,4),'RIFF');
  assert.equal(file.toString('ascii',8,12),'WEBP');
  assert.ok(statSync(new URL('../'+bg.imageUrl,import.meta.url)).size<25000);
 }
 assert.equal(validBackgroundId('b12'),true);
 assert.equal(validBackgroundId('b21'),true);
 assert.equal(validBackgroundId('b22'),false);
});
test('one full-card image layer resets to the original free style and cannot accept untrusted URLs',()=>{
 const styles=new Map(),removed=[];
 const element={style:{setProperty(k,v){styles.set(k,v)},removeProperty(k){styles.delete(k);removed.push(k)},set background(v){styles.set('background',v)}},dataset:{},removeAttribute(){}};
 applyCardBackground(element,'b08');
 assert.equal(styles.get('--pk-card-art'),'url("images/backgrounds/b08.webp")');
 assert.equal(element.dataset.backgroundId,'b08');
 applyCardBackground(element,'b01');
 assert.equal(styles.get('--pk-card-art'),'none');
 applyCardBackground(element,'b12');
 assert.equal(styles.get('--pk-card-art'),'url("images/backgrounds/b12.webp")');
 applyCardBackground(element,'b00');
 assert.ok(removed.includes('--pk-card-art'));
 applyCardBackground(element,'url("https://unknown.invalid/evil.webp")');
 assert.equal(styles.has('--pk-card-art'),false);
 const css=read('room-background-theme.css');
 assert.match(css,/background-size:cover,var\(--pk-card-pattern-size/);
 assert.match(css,/background-position:right center,center center/);
 assert.match(css,/background-repeat:no-repeat,repeat/);
});
test('frontend only allows exact 100/300 bank-approved prices and preserves owned-state behavior',()=>{
 const shop=read('js/shop.js');
 assert.match(shop,/const isPastel=\/\^b0\[1-7\]\$/);
 assert.match(shop,/const isIllustrated=\/\^b\(0\[8-9\]\|1\[0-9\]\|2\[01\]\)\$/);
 assert.match(shop,/approved.price===300&&item.price===300/);
 const background=shop.slice(shop.indexOf('function backgroundCard(item){'),shop.indexOf('function render(){'));
 assert.match(background,/action.className=action.disabled\?'secondary':''/);
 assert.match(background,/state.owned\[item.id\]===true/);
 assert.match(background,/state.catalog\[item.id\]\?\.price===item.price/);
 assert.match(read('shop.html'),/shop\.js\?v=bg640/);
});
test('new 300-unit catalog publication is additive and preserves prices for existing stock',()=>{
 const src=read('bank-finance-appscript/PurplekitSettlement.gs');
 const vm=createContext({CFG:{SSID:'mock-bank'},LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})}});
 runInContext(src+'\n;globalThis.__publishIllustrated=shopPublishIllustratedBackgrounds;',vm);
 const all=vm.shopCatalog_();
 const old=Object.fromEntries(Object.entries(all).filter(([id])=>!ids.includes(id)));
 const ops=[];
 vm.shopTxSheet_=()=>({});vm.shopOwnSheet_=()=>({});vm.shopReceiptSheet_=()=>({});
 vm.shopAccount_=id=>id==='SHOP'?{role:'MASTER',status:'ACTIVE'}:null;
 vm.shopDb_=(path,method,value)=>{
  if(path==='v9/shop/catalog'&&method==='get')return old;
  if(path==='v9/shop/catalog'&&method==='patch'){ops.push(value);Object.assign(old,value);return value;}
  throw Error('unexpected database mutation: '+path);
 };
 const first=vm.__publishIllustrated();
 assert.equal(first.totalCatalogItems,65);
 assert.equal(first.price,300);
 assert.equal(first.paymentsStateUnchanged,true);
 assert.deepEqual(Object.keys(ops[0]).sort(),ids);
 for(const id of ids){assert.equal(old[id].price,300);assert.equal(old[id].category,'background');}
 const second=vm.__publishIllustrated();
 assert.equal(second.newBackgrounds.length,0);
 assert.equal(ops.length,1);
});

test('nine new backgrounds use approved 300-unit WebP assets and additive publication',()=>{
 const newIds=['b13','b14','b15','b16','b17','b18','b19','b20','b21'];
 for(const id of newIds){
  const bg=BACKGROUND_PRESETS.find(x=>x.id===id);
  assert.equal(bg.price,300);assert.equal(bg.finish,'illustration');assert.equal(bg.starter,false);
  assert.equal(bg.imageUrl,'images/backgrounds/'+id+'.webp');
  const file=readFileSync(new URL('../'+bg.imageUrl,import.meta.url));
  assert.equal(file.toString('ascii',0,4),'RIFF');assert.equal(file.toString('ascii',8,12),'WEBP');
  assert.ok(file.length<25000);
 }
 const vm=createContext({CFG:{SSID:'mock-bank'},LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})}});
 runInContext(read('bank-finance-appscript/PurplekitSettlement.gs'),vm);
 const all=vm.shopCatalog_(),old=Object.fromEntries(Object.entries(all).filter(([id])=>!newIds.includes(id)));
 const ops=[];vm.shopTxSheet_=()=>({});vm.shopOwnSheet_=()=>({});vm.shopReceiptSheet_=()=>({});
 vm.shopAccount_=()=>({role:'MASTER',status:'ACTIVE'});
 vm.shopDb_=(path,method,value)=>{assert.equal(path,'v9/shop/catalog');if(method==='get')return old;if(method==='patch'){ops.push(value);Object.assign(old,value);return value;}throw Error(method);};
 const first=vm.shopPublishNewBackgrounds();assert.equal(first.totalCatalogItems,65);assert.equal(first.price,300);assert.equal(first.paymentsStateUnchanged,true);
 assert.deepEqual(Object.keys(ops[0]).sort(),newIds);assert.equal(vm.shopPublishNewBackgrounds().newBackgrounds.length,0);assert.equal(ops.length,1);
});

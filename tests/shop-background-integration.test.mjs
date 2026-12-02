import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BACKGROUND_PRESETS,validBackgroundId,backgroundPreset,applyCardBackground} from '../js/shop-catalog-presets.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('background IDs and 100-unit prices are stable before checkout is enabled',()=>{
 assert.deepEqual(BACKGROUND_PRESETS.map(x=>x.id),['b00','b01','b02','b03','b04','b05','b06','b07']);
 assert.equal(BACKGROUND_PRESETS[0].price,0);
 for(const p of BACKGROUND_PRESETS.slice(1)){assert.equal(p.price,100);assert.equal(p.starter,false);}
 assert.equal(validBackgroundId('b01'),true);
 assert.equal(validBackgroundId('b08'),false);
 assert.equal(backgroundPreset('b08').id,'b00');
});

test('member-card backgrounds use only trusted color palette values',()=>{
 let background='',cleared=false,attrRemoved=false;
 const node={style:{set background(x){background=x;},removeProperty(x){if(x==='background')cleared=true;}},dataset:{},removeAttribute(x){if(x==='data-background-id')attrRemoved=true;}};
 applyCardBackground(node,'b01');
 assert.equal(background,BACKGROUND_PRESETS[1].colors[0]);
 assert.equal(node.dataset.backgroundId,'b01');
 applyCardBackground(node,'b00');
 assert.equal(cleared,true);assert.equal(attrRemoved,true);
 applyCardBackground(node,'url(javascript:alert(1))');
 assert.equal(background,BACKGROUND_PRESETS[1].colors[0], 'no untrusted user style is applied');
});

test('background purchase submits item ID only, and requires true server catalog price',()=>{
 const src=read('js/shop.js');
 assert.match(src,/const approved=state.catalog\[id\]/);
 assert.match(src,/approved.category!=='background'/);
 assert.match(src,/approved.price!==100/);
 assert.match(src,/!state.enabled/);
 assert.match(src,/await set\(newRef,\{itemId:id,createdAt:serverTimestamp\(\)\}\)/);
 assert.doesNotMatch(src,/await set\(newRef,\{[^}]*price/);
 assert.match(src,/function equipBackground\(id,button\)/);
 assert.match(src,/state.owned\[id\]!==true/);
});

test('bank background equip is reflected in both room views after owner verification',()=>{
 const join=read('js/join.js'),host=read('js/rooms.js');
 assert.match(join,/owned.val\(\)\?\.\[chosenBackground\]===true/);
 assert.match(join,/backgroundId:bankEquippedBackground/);
 assert.match(join,/applyCardBackground\(el,member.backgroundId\)/);
 assert.match(host,/backgroundId:value.profile.backgroundId\|\|'b00'/);
 assert.match(host,/applyCardBackground\(el,item.backgroundId\)/);
 assert.match(read('js/rules-v9.js'),/profile.backgroundId=/);
});

test('catalog staging cannot enable purchases or alter bank balances',()=>{
 const source=read('bank-finance-appscript/PurplekitSettlement.gs');
 const start=source.indexOf('function shopStageBackgroundCatalog()');
 const end=source.indexOf('/** Time trigger worker;');
 assert.ok(start>=0&&end>start);
 const block=source.slice(start,end);
 assert.match(block,/shopDb_\('v9\/shop\/enabled','get'\)/);
 assert.match(block,/shopDb_\('v9\/shop\/catalog','put',catalog\)/);
 assert.doesNotMatch(block,/shopEnablePayments\(|batchUpdate|shopPurchase_|shopSyncBalances_|shopTick\(/);
});

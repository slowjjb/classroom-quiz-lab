import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BACKGROUND_PRESETS,validBackgroundId,backgroundPreset,backgroundPatternLayer,applyCardBackground} from '../js/shop-catalog-presets.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('original free + seven 100-unit backgrounds coexist with five new 300-unit illustrated products',()=>{
 assert.deepEqual(BACKGROUND_PRESETS.map(x=>x.id),Array.from({length:13},(_,i)=>'b'+String(i).padStart(2,'0')));
 assert.equal(BACKGROUND_PRESETS[0].price,0);
 for(const item of BACKGROUND_PRESETS.slice(1,8)){assert.equal(item.price,100);assert.equal(item.starter,false);}
 for(const item of BACKGROUND_PRESETS.slice(8)){
  assert.equal(item.price,300);assert.equal(item.starter,false);
  assert.equal(item.finish,'illustration');
  assert.equal(item.imageUrl,'images/backgrounds/'+item.id+'.webp');
 }
 assert.equal(validBackgroundId('b01'),true);
 assert.equal(validBackgroundId('b08'),true);
 assert.equal(validBackgroundId('b12'),true);
 assert.equal(validBackgroundId('b13'),false);
 assert.equal(backgroundPreset('b13').id,'b00');
});

test('member-card backgrounds use only trusted color palette values',()=>{
 let background='',attrRemoved=false;
 const props=new Map(),cleared=[];
 const node={style:{
   set background(value){background=value;},
   setProperty(key,value){props.set(key,value);},
   removeProperty(key){cleared.push(key);props.delete(key);}
 },dataset:{},removeAttribute(x){if(x==='data-background-id')attrRemoved=true;}};
 applyCardBackground(node,'b01');
 assert.equal(background,BACKGROUND_PRESETS[1].colors[0]);
 assert.equal(props.get('--pk-card-base'),BACKGROUND_PRESETS[1].colors[0]);
 assert.equal(props.get('--pk-card-pattern'),'none');
 assert.equal(node.dataset.backgroundId,'b01');
 applyCardBackground(node,'b08');
 assert.equal(props.get('--pk-card-art'),'url("images/backgrounds/b08.webp")');
 applyCardBackground(node,'b00');
 assert.ok(cleared.includes('background'));
 assert.ok(cleared.includes('--pk-card-art'));
 assert.ok(cleared.includes('--pk-card-base'));
 assert.ok(cleared.includes('--pk-card-pattern'));
 assert.equal(attrRemoved,true);
 applyCardBackground(node,'url(javascript:alert(1))');
 assert.equal(background,BACKGROUND_PRESETS[8].colors[0], 'untrusted input does not change the last approved color');
 assert.equal(props.has('--pk-card-base'),false);
});

test('background purchase submits item ID only, and requires true server catalog price',()=>{
 const src=read('js/shop.js');
 assert.match(src,/const approved=state.catalog\[id\]/);
 assert.match(src,/const isPastel=/);
 assert.match(src,/const isJoseon=/);
 assert.match(src,/const isIllustrated=/);
 assert.match(src,/approved.price===300/);
 assert.match(src,/approved.price===100/);
 assert.match(src,/approved.price===200/);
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

test('paid card has one uninterrupted paint layer behind transparent sprite in both rooms',()=>{
 const css=read('room-background-theme.css'),host=read('rooms.html'),join=read('join.html'),shop=read('shop.html');
 for(const html of [host,join,shop])assert.match(html,/room-background-theme\.css\?v=bg642-fit/);
 assert.match(css,/#room-detail #room-members \.student-item\[data-background-id\]/);
 assert.match(css,/\.join-page #join-members \.student-item\[data-background-id\]/);
 assert.match(css,/#room-detail #room-members \.student-item\[data-background-id\] > \.avatar-pixel/);
 assert.match(css,/\.join-page #join-members \.student-item\.avatar-member\[data-background-id\] > \.avatar-pixel/);
 assert.match(css,/background:transparent !important/);
 assert.match(css,/background-image:var\(--pk-card-art, none\),var\(--pk-card-pattern, none\)/);
 assert.match(css,/background-repeat:no-repeat,repeat/);
 assert.match(css,/pointer-events:none/);
 assert.match(read('js/shop.js'),/applyCardBackground\(preview,item.id\)/);
});

test('future decorative patterns are whitelist only; no pattern purchases yet',()=>{
 const dots=backgroundPatternLayer('soft-dots');
 const stripes=backgroundPatternLayer('soft-stripes');
 assert.match(dots.image,/radial-gradient/);
 assert.match(stripes.image,/repeating-linear-gradient/);
 assert.equal(backgroundPatternLayer('url(https://evil.test/x)'),null);
 assert.ok(BACKGROUND_PRESETS.every(item=>item.pattern===null));
 for(const p of BACKGROUND_PRESETS.slice(1,8))assert.equal(p.price,100);
 for(const p of BACKGROUND_PRESETS.slice(8))assert.equal(p.price,300);
});

test('illustrated and solid backgrounds use the same compact shop preview dimensions',()=>{
 const css=read('shop.css'),html=read('shop.html'),js=read('js/shop.js');
 // Same 210px / 60px swatch for all backgrounds, 55px on mobile.
 assert.ok(css.includes('.shop-background-preview{width:min(100%,210px);min-height:60px'));
 assert.ok(css.includes('.shop-background-preview{min-height:55px'));
 assert.ok(!css.includes('.shop-background-preview.shop-illustrated-preview{width:100%;min-height:82px'));
 assert.ok(js.includes("if(item.finish==='illustration')preview.classList.add('shop-illustrated-preview');"));
 assert.ok(html.includes('shop.css?v=bg641-preview'));
 // Actual teacher/student room backgrounds continue filling the entire card.
 assert.ok(read('room-background-theme.css').includes('background-size:cover,var(--pk-card-pattern-size, auto);'));
});

test('illustrated scene artwork is 15% smaller within the same preview and lobby card',()=>{
 const css=read('room-background-theme.css');
 // The base style (pastel and default card) is unchanged.
 assert.ok(css.includes('background-size:cover,var(--pk-card-pattern-size, auto);'));
 // Only the five illustration SKUs receive the non-repeating 85% scene artwork.
 for(let n=8;n<=12;n++){
  assert.ok(css.includes('[data-background-id="b'+String(n).padStart(2,'0')+'"]'));
 }
 assert.ok(css.includes('background-size:auto 85%,var(--pk-card-pattern-size,auto);'));
 assert.ok(css.includes('background-position:right center,center center;'));
 assert.ok(css.includes('background-repeat:no-repeat,repeat;'));
 for(const path of ['shop.html','join.html','rooms.html']){
  assert.ok(read(path).includes('room-background-theme.css?v=bg642-fit'),path);
 }
 // The compact store preview frame should stay identical to seven pastel cards.
 const shopCss=read('shop.css');
 assert.ok(shopCss.includes('.shop-background-preview{width:min(100%,210px);min-height:60px'));
 assert.ok(!shopCss.includes('.shop-background-preview.shop-illustrated-preview{width:100%;min-height:82px'));
});

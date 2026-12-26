import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
import {BACKGROUND_PRESETS,applyCardBackground,validBackgroundId} from '../js/shop-catalog-presets.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const ids=['b08','b09','b10','b11','b12'];
test('five 300-unit illustrated backgrounds have existing wide WebP files and trusted URLs',()=>{
 assert.ok(BACKGROUND_PRESETS.length>=22);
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
 assert.equal(validBackgroundId('invalid'),false);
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
 assert.match(shop,/approved.price===item.price/);
 assert.match(shop,/approvedItem\(local,category\)/);
 const background=shop.slice(shop.indexOf('function backgroundCard(item){'),shop.indexOf('function render(){'));
 assert.match(background,/action.className=action.disabled\?'secondary':''/);
 assert.match(background,/state.owned\[item.id\]===true/);
 assert.match(background,/approvedItem\(item,'background'\)/);
 assert.match(read('shop.html'),/shop\.js\?v=bg640/);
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
});

test('six approved wuxia banners are 300-unit right-aligned, trusted wide WebP assets',()=>{
 const names=['청죽림','소림 연무장','화산 절경','강호 객잔','월하정','비룡폭포'];
 for(const [i,name] of names.entries()){
  const id='b'+(22+i),bg=BACKGROUND_PRESETS.find(x=>x.id===id);
  assert.equal(bg.name,name);assert.equal(bg.price,300);assert.equal(bg.starter,false);
  assert.equal(bg.finish,'illustration');assert.equal(bg.imageUrl,'images/backgrounds/'+id+'.webp');
  assert.equal(validBackgroundId(id),true);
  const file=readFileSync(new URL('../'+bg.imageUrl,import.meta.url));
  assert.equal(file.toString('ascii',0,4),'RIFF');assert.equal(file.toString('ascii',8,12),'WEBP');
  assert.equal(file.toString('ascii',12,16),'VP8 ');
  assert.equal(file.readUInt16LE(26)&0x3fff,640);assert.equal(file.readUInt16LE(28)&0x3fff,160);
  assert.ok(file.length<25000);
 }
});

test('six approved western fantasy banners use trusted 640×160 WebP and 300-unit prices',()=>{
 const names=['태양의 왕성','기사 훈련장','정령의 숲','달빛 요새','설원의 성채','왕국의 시장'];
 for(const [i,name] of names.entries()){
  const id='b'+(28+i),bg=BACKGROUND_PRESETS.find(x=>x.id===id);
  assert.equal(bg.name,name);assert.equal(bg.price,300);assert.equal(bg.starter,false);
  assert.equal(bg.finish,'illustration');assert.equal(bg.imageUrl,'images/backgrounds/'+id+'.webp');
  assert.equal(validBackgroundId(id),true);
  const file=readFileSync(new URL('../'+bg.imageUrl,import.meta.url));
  assert.equal(file.toString('ascii',0,4),'RIFF');assert.equal(file.toString('ascii',8,12),'WEBP');
  assert.equal(file.toString('ascii',12,16),'VP8 ');
  assert.equal(file.readUInt16LE(26)&0x3fff,640);assert.equal(file.readUInt16LE(28)&0x3fff,160);
  assert.ok(file.length<25000);
 }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {AVATARS,normalizeAvatarId,avatarImageUrl} from '../js/avatars.js';
import {BACKGROUND_PRESETS,backgroundPreset,validBackgroundId} from '../js/shop-catalog-presets.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

const premium=[['a21','포졸'],['a22','수문장'],['a23','양반'],['a24','왕'],['a25','중전'],['a26','궁녀'],['a27','조선 궁수'],['a28','조선 장수'],['a29','남자 아이돌'],['a30','여자 아이돌'],['a31','떡볶이 장군'],['a32','컵라면 마법사'],['a33','오답 마왕'],['a34','일본 장수'],['a35','일본 병사'],['a36','명나라 장군'],['a37','명나라 병사'],['a38','영국 근위병']];
test('18 premium sprites coexist with the 20 original free avatars',()=>{
 assert.ok(AVATARS.length>=38);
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
 assert.equal(normalizeAvatarId('invalid'),'a01');
 assert.match(read('js/join.js'),/AVATARS\.filter\(item=>item\.starter!==false\)/);
 assert.match(read('js/join.js'),/availableAvatars\(\)\.some\(avatar=>avatar\.id===id\)/);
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
 assert.match(shop,/const registered=premium&&approvedItem\(item,'avatar'\)/);
 assert.match(shop,/action.disabled=!premium\|\|!registered\|\|!state.enabled\|\|pending\|\|!sufficient/);
 assert.match(shop,/approvedItem\(local,category\)/);
 const server=read('bank-finance-appscript/PurplekitSettlement.gs');
 assert.match(server,/function shopPublishCatalog\(\)/);
 assert.match(server,/\['a21','포졸',200\]/);
 assert.match(server,/\['a26','궁녀',200\]/);
 assert.match(server,/if\(!\/\^a\(0\[1-9\]\|1\[0-9\]\|20\)\$\/\.test\(itemId\)\|\|price!==0\)continue/);
});
test('premium product IDs are accepted only by bank-authorized rules',()=>{
 const rules=JSON.parse(read('database.rules.json')).rules;
 assert.match(rules.v9.shop.requests['$uid']['$req'].itemId['.validate'],/v9\/shop\/catalog/);
 assert.match(rules.v9.shop.equipped['$uid'].avatarId['.validate'],/v9\/shop\/catalog/);
 assert.match(rules.v2.rooms['$code'].members['$uid'].profile.avatarId['.validate'],/v9\/shop\/catalog/);
 assert.match(rules.v2.rooms['$code'].members['$uid'].profile.avatarId['.validate'],/v9\/shop\/owned/);
});

// Execute the real join module with an isolated mock DOM/Firebase, not production.
import {createContext,runInContext} from 'node:vm';
function lobbyFixture({bank=true,enabled=true}={}){
 const uid=bank?'bank-50154':'guest-demo',code='123456',user={uid,isAnonymous:!bank,getIdTokenResult:async()=>({signInProvider:'custom',claims:{bankStudent:true,bankAccountId:'50154'}})};
 const profile={name:'학생',joinedAt:123,avatarId:'a01',backgroundId:'b01',clientBuild:639};
 const ownership=Object.fromEntries(AVATARS.filter(a=>a.starter!==false).map(a=>[a.id,true]));
 ownership.a21=true;ownership.b01=true;
 const elements=new Map(),writes=[],subscriptions=new Map();
 function el(){return {value:'',open:false,hidden:false,children:[],dataset:{},classList:{toggle(){}},events:{},
  replaceChildren(...children){this.children=children;},append(...children){this.children.push(...children);},
  querySelectorAll(selector){return this.children.filter(c=>selector==='[data-avatar-id]'?c.dataset?.avatarId:c.dataset?.backgroundChoice);},setAttribute(key,value){this[key]=value;},
  addEventListener(type,fn){this.events[type]=fn;},showModal(){this.open=true;},close(){this.open=false;}
 };}
 const getEl=id=>{if(!elements.has(id))elements.set(id,el());return elements.get(id);};
 getEl('join-code').value=code;getEl('join-name').value=profile.name;
 const snap=value=>({val:()=>value,exists:()=>value!=null});
 const ownedPath='v9/shop/owned/'+uid;
 const store=()=>{const data=new Map();return {getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};};
 const session=store();let authChange;let guestSignIns=0;
 const noop=()=>{};
 const auth={currentUser:user,authStateReady:async()=>{}};
 const ctx=createContext({document:{getElementById:getEl,createElement:el},location:{search:''},URL,URLSearchParams,localStorage:store(),sessionStorage:session,history:{replaceState:noop},
  auth,db:{},isConfigured:true,formatError:e=>String(e),APP_BUILD:639,APP_VERSION:'test',checkPublishedVersion:async()=>({}),checkRoomVersion:()=>({ok:true}),
  AVATARS,normalizeAvatarId,avatarInfo:id=>AVATARS.find(a=>a.id===normalizeAvatarId(id)),createAvatarImage:el,BACKGROUND_PRESETS,backgroundPreset,validBackgroundId,applyCardBackground:(el,id)=>{el.dataset.previewBackground=id;},
  browserLocalPersistence:{},setPersistence:async()=>{},onAuthStateChanged:(_auth,callback)=>{authChange=callback;},getBankStudentName:()=>'',signInAnonymously:async()=>{guestSignIns++;throw Error('unexpected guest signin');},normalizeName:n=>n,
  ref:(db,path='')=>path,get:async path=>snap(path===ownedPath?ownership:path==='v9/shop/enabled'?enabled:path.includes('/equipped/')?{avatarId:'a01',backgroundId:'b01'}:path.endsWith('/meta')?{state:'lobby',mode:'classic'}:path.endsWith('/profile')?profile:true),
  update:async(path,payload)=>writes.push([path,JSON.parse(JSON.stringify(payload))]),runTransaction:async()=>({committed:true}),
  onValue:(path,cb,error)=>{subscriptions.set(path,{cb,error});return ()=>subscriptions.delete(path);},
  onDisconnect:()=>({cancel:async()=>{},remove:async()=>{}}),remove:async()=>{},set:async()=>{},push:()=>'',serverTimestamp:()=>123,
  startQuizView:noop,stopQuizView:noop,startGoldView:noop,stopGoldView:noop,startFishingView:noop,stopFishingView:noop,startRacingGarageView:noop,stopRacingGarageView:noop,startRacingGame:noop,stopRacingGame:noop,setAvatarRoster:noop,releaseRacingCarOnExplicitLeave:async()=>{}
 });
 const js=read('js/join.js').replace(/^import .*;$/gm,'').replaceAll('import.meta.url',JSON.stringify('https://example.test/js/join.js'));
 runInContext(js,ctx);
 return {uid,code,ctx,auth,user,session,changeAuth:user=>{auth.currentUser=user;authChange(user);},guestSignIns:()=>guestSignIns,ownedPath,ownership,subscriptions,writes,getEl,snap,run:code=>runInContext(code,ctx),ids:()=>getEl('avatar-grid').children.map(x=>x.dataset?.avatarId).filter(Boolean)};
}
test('joined bank student sees newly purchased avatars live, chooses without leaving, and preserves the room',async()=>{
 const f=lobbyFixture();
 await f.run('joinRoom()');
 assert.equal(f.getEl('avatar-choose').hidden,false);
 f.getEl('avatar-choose').events.click();
 assert.equal(f.ids().length,21);
 assert.ok(f.ids().includes('a21'));
 assert.ok(!f.ids().includes('a38'));
 const sub=f.subscriptions.get(f.ownedPath);
 sub.cb(f.snap({...f.ownership,a38:true,a99:true,a22:'true'}));
 assert.ok(f.ids().includes('a38'));
 assert.ok(!f.ids().includes('a99'));
 assert.ok(!f.ids().includes('a22'));
 await f.run("chooseAvatar('a22')");
 assert.equal(f.writes.length,0);
 await f.run("chooseAvatar('a38')");
 assert.deepEqual(f.writes,[['',{['v9/shop/equipped/'+f.uid+'/avatarId']:'a38',['v2/rooms/'+f.code+'/members/'+f.uid+'/profile/avatarId']:'a38'}]]);
 assert.equal(f.run('active'),true);
 assert.equal(f.run('activeCode'),f.code);
 assert.equal(f.getEl('avatar-dialog').open,false);
 f.getEl('avatar-choose').events.click();
 sub.error();
 assert.equal(f.ids().length,0);
 await f.run("chooseAvatar('a21')");
 assert.equal(f.writes.length,1);
 await f.run('leaveRoom(false)');
 assert.equal(f.subscriptions.has(f.ownedPath),false);
 sub.cb(f.snap({a38:true}));
 assert.equal(f.run('bankOwned'),null);
});
test('disabled payments still permit owned equipment; guests see only legacy free avatars',async()=>{
 const bank=lobbyFixture({enabled:false});
 await bank.run('joinRoom()');
 bank.getEl('avatar-choose').events.click();
 assert.ok(bank.ids().includes('a21'));
 await bank.run("chooseAvatar('a21')");
 assert.equal(bank.writes.at(-1)[0],'');
 const guest=lobbyFixture({bank:false});
 await guest.run('joinRoom()');
 guest.getEl('avatar-choose').events.click();
 assert.equal(guest.ids().length,20);
 await guest.run("chooseAvatar('a21')");
 assert.equal(guest.writes.length,0);
 await guest.run("chooseAvatar('a02')");
 assert.deepEqual(guest.writes,[['v2/rooms/123456/members/guest-demo/profile',{avatarId:'a02'}]]);
 assert.equal(guest.subscriptions.has(guest.ownedPath),false);
});

test('shop link keeps the room code; auth loss preserves bank room, blocks guest, and restores same UID',async()=>{
 const f=lobbyFixture();
 await f.run('joinRoom()');
 const link=new URL(f.getEl('avatar-shop-link').href);
 assert.equal(link.searchParams.get('code'),f.code);
 assert.equal(link.searchParams.get('from'),'lobby');
 const saved=JSON.parse(f.session.getItem('quizlab-v2-active-room'));
 assert.equal(saved.uid,f.uid);
 f.changeAuth(null);
 await new Promise(r=>setImmediate(r));
 assert.equal(f.run('active'),false);
 assert.deepEqual(JSON.parse(f.session.getItem('quizlab-v2-active-room')),saved);
 assert.match(f.getEl('join-feedback').textContent,/같은 학급은행 계정/);
 await f.run('joinRoom()');
 assert.equal(f.guestSignIns(),0);
 f.changeAuth({uid:'different-guest',isAnonymous:true});
 await f.run('joinRoom()');
 assert.equal(f.run('active'),false);
 f.changeAuth(f.user);
 await new Promise(r=>setImmediate(r));
 assert.equal(f.run('active'),true);
 assert.equal(f.run('activeUser.uid'),f.uid);
 await f.run('leaveRoom()');
 assert.equal(f.session.getItem('quizlab-v2-active-room'),null);
 f.changeAuth(null);
 await f.run('joinRoom()');
 assert.equal(f.guestSignIns(),0);
 f.changeAuth(f.user);
 await f.run('joinRoom()');
 assert.equal(f.run('active'),true);
});


test('wardrobe background tab shows default and owned only, updates live, and saves both leaves without changing avatar or room',async()=>{
 const f=lobbyFixture();
 await f.run('joinRoom()');
 f.getEl('avatar-choose').events.click();
 assert.equal(f.getEl('avatar-style-tabs').hidden,false);
 assert.equal(f.getEl('background-grid').hidden,true);
 f.getEl('background-tab').events.click();
 assert.equal(f.getEl('avatar-grid').hidden,true);
 assert.equal(f.getEl('background-grid').hidden,false);
 assert.equal(f.getEl('background-tab')['aria-pressed'],'true');
 const cards=()=>f.getEl('background-grid').children;
 const ids=()=>cards().map(x=>x.dataset.backgroundChoice);
 assert.deepEqual(ids(),['b00','b01']);
 assert.equal(cards()[1]['aria-pressed'],'true');
 assert.equal(cards()[1].children[0].dataset.previewBackground,'b01');
 f.subscriptions.get(f.ownedPath).cb(f.snap({...f.ownership,b21:true,b02:'true',b99:true,c36:true}));
 assert.deepEqual(ids(),['b00','b01','b21']);
 await f.run("chooseBackground('b02')");
 await f.run("chooseBackground('b99')");
 await f.run("chooseBackground('c36')");
 assert.equal(f.writes.length,0);
 await f.run("chooseBackground('b21')");
 assert.deepEqual(f.writes,[['',{['v9/shop/equipped/'+f.uid+'/backgroundId']:'b21',['v2/rooms/'+f.code+'/members/'+f.uid+'/profile/backgroundId']:'b21'}]]);
 assert.equal(f.run('currentBackgroundId'),'b21');
 assert.equal(f.run('currentAvatarId'),'a01');
 assert.equal(f.run('active'),true);
 assert.equal(f.run('activeCode'),f.code);
 assert.equal(f.getEl('avatar-dialog').open,false);
 f.getEl('avatar-choose').events.click();
 f.getEl('background-tab').events.click();
 assert.equal(cards()[2]['aria-pressed'],'true');
 await f.run("chooseBackground('b00')");
 assert.equal(f.run('currentBackgroundId'),'b00');
 f.getEl('avatar-choose').events.click();
 f.getEl('background-tab').events.click();
 f.subscriptions.get(f.ownedPath).error();
 assert.deepEqual(ids(),['b00']);
 await f.run("chooseBackground('b21')");
 assert.equal(f.writes.length,2);
 await f.run('leaveRoom(false)');
 await f.run("chooseBackground('b00')");
 assert.equal(f.writes.length,2);
});

test('background tab is bank-student only and existing owned backgrounds work with purchases disabled',async()=>{
 const guest=lobbyFixture({bank:false});await guest.run('joinRoom()');
 guest.getEl('avatar-choose').events.click();
 assert.equal(guest.getEl('avatar-style-tabs').hidden,true);
 guest.getEl('background-tab').events.click();
 assert.equal(guest.getEl('background-grid').hidden,true);
 await guest.run("chooseBackground('b01')");
 assert.equal(guest.writes.length,0);
 const bank=lobbyFixture({enabled:false});await bank.run('joinRoom()');
 bank.getEl('avatar-choose').events.click();
 bank.getEl('background-tab').events.click();
 await bank.run("chooseBackground('b00')");
 assert.equal(bank.writes.length,1);
});

for(const id of ['a39','a47','a48','a49','a50','a51'])test('animated avatar '+id+' purchased while in lobby becomes selectable without rejoining',async()=>{
 const f=lobbyFixture();
 await f.run('joinRoom()');
 f.getEl('avatar-choose').events.click();
 assert.ok(!f.ids().includes(id));
 await f.run("chooseAvatar("+JSON.stringify(id)+")");
 assert.equal(f.writes.length,0);
 f.subscriptions.get(f.ownedPath).cb(f.snap({...f.ownership,[id]:true}));
 assert.ok(f.ids().includes(id));
 await f.run("chooseAvatar("+JSON.stringify(id)+")");
 assert.deepEqual(f.writes,[['',{['v9/shop/equipped/'+f.uid+'/avatarId']:id,['v2/rooms/'+f.code+'/members/'+f.uid+'/profile/avatarId']:id}]]);
 assert.equal(f.run('active'),true);
});

for(const id of ['b22','b23','b24','b25','b26','b27','b28','b29','b30','b31','b32','b33'])test('newly purchased illustrated background '+id+' updates wardrobe without rejoining',async()=>{
 const f=lobbyFixture();await f.run('joinRoom()');
 f.getEl('avatar-choose').events.click();f.getEl('background-tab').events.click();
 const ids=()=>f.getEl('background-grid').children.map(x=>x.dataset.backgroundChoice);
 assert.ok(!ids().includes(id));
 await f.run("chooseBackground("+JSON.stringify(id)+")");
 assert.equal(f.writes.length,0);
 f.subscriptions.get(f.ownedPath).cb(f.snap({...f.ownership,[id]:true}));
 assert.ok(ids().includes(id));
 await f.run("chooseBackground("+JSON.stringify(id)+")");
 assert.deepEqual(f.writes,[['',{['v9/shop/equipped/'+f.uid+'/backgroundId']:id,['v2/rooms/'+f.code+'/members/'+f.uid+'/profile/backgroundId']:id}]]);
 assert.equal(f.run('currentAvatarId'),'a01');assert.equal(f.run('active'),true);
});

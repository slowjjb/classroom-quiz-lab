import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test,{before,after,beforeEach} from 'node:test';
import {initializeTestEnvironment,assertFails,assertSucceeds} from '@firebase/rules-unit-testing';
import {ref,get,set,update,serverTimestamp} from 'firebase/database';

let env;
const rules=readFileSync(new URL('../database.rules.json',import.meta.url),'utf8');
const bank=(id)=>env.authenticatedContext('bank-'+id,{
  bankStudent:true,bankAccountId:id,firebase:{sign_in_provider:'custom'}
}).database();
const google=()=>env.authenticatedContext('random-google-student',{
  firebase:{sign_in_provider:'google.com'}
}).database();
const guest=()=>env.authenticatedContext('guest-test',{
  firebase:{sign_in_provider:'anonymous'}
}).database();
const withoutAuth=()=>env.unauthenticatedContext().database();

before(async()=>{
 env=await initializeTestEnvironment({
  projectId:'demo-purplekit-shop-security',
  database:{rules,host:'127.0.0.1',port:9000}
 });
});
after(async()=>{if(env)await env.cleanup()});
beforeEach(async()=>{
 await env.clearDatabase();
 await env.withSecurityRulesDisabled(async ctx=>{
  await set(ref(ctx.database(),'v9/shop'),{
   enabled:false,
   catalog:Object.fromEntries(JSON.parse(readFileSync(new URL('../catalog.json',import.meta.url),'utf8')).items.filter(x=>!(x.category==='car'&&x.starter)).map(({id,name,category,price})=>[id,{id,name,category,price}])),
   balances:{'bank-50154':{balance:500},'bank-50155':{balance:750}},
   owned:{'bank-50154':{a01:true,a02:true,a21:true,a27:true,a28:true,a29:true,a38:true,c31:true,b01:true,b08:true},'bank-50155':{a01:true}},
   equipped:{'bank-50154':{avatarId:'a01',backgroundId:'b00'}},
  });
 });
});
test('owner reads own balance, owned items, equipment and catalog, but no other account data',async()=>{
 const alice=bank('50154');
 for(const path of ['v9/shop/catalog','v9/shop/enabled','v9/shop/balances/bank-50154',
   'v9/shop/owned/bank-50154','v9/shop/equipped/bank-50154'])
  await assertSucceeds(get(ref(alice,path)));
 for(const path of ['v9/shop/balances/bank-50155','v9/shop/owned/bank-50155',
  'v9/shop/equipped/bank-50155','v9/shop/balances'])
  await assertFails(get(ref(alice,path)));
});
test('guest, Google account and unauthenticated access never see individual bank data',async()=>{
 for(const who of [guest(),google(),withoutAuth()]){
  await assertFails(get(ref(who,'v9/shop/balances/bank-50154')));
  await assertFails(get(ref(who,'v9/shop/owned/bank-50154')));
  await assertFails(get(ref(who,'v9/shop/equipped/bank-50154')));
 }
 await assertFails(get(ref(withoutAuth(),'v9/shop/catalog')));
});
test('students cannot change bank balances, catalog, activation or ownership',async()=>{
 const alice=bank('50154');
 for(const [path,value] of [
  ['v9/shop/balances/bank-50154',{balance:999999}],
  ['v9/shop/owned/bank-50154/a03',true],
  ['v9/shop/catalog/b01/price',0],
  ['v9/shop/enabled',true],
  ['v9/shop/requests/bank-50155/-N123456789012345',{itemId:'b01',createdAt:Date.now()}],
 ])await assertFails(set(ref(alice,path),value));
});
test('users may equip only owned avatars even when payments are disabled',async()=>{
 const alice=bank('50154');
 await assertSucceeds(set(ref(alice,'v9/shop/equipped/bank-50154'),{avatarId:'a02'}));
 await assertFails(set(ref(alice,'v9/shop/equipped/bank-50154'),{avatarId:'a03'}));
 await assertFails(set(ref(alice,'v9/shop/equipped/bank-50154'),{avatarId:'a02',balance:123}));
 await assertFails(set(ref(alice,'v9/shop/equipped/bank-50155'),{avatarId:'a01'}));
 // Owned background may be equipped with a known owned avatar.
 await assertSucceeds(set(ref(alice,'v9/shop/equipped/bank-50154'),{avatarId:'a02',backgroundId:'b01'}));
 await assertSucceeds(set(ref(alice,'v9/shop/equipped/bank-50154'),{avatarId:'a02',backgroundId:'b00'}));
 await assertFails(set(ref(alice,'v9/shop/equipped/bank-50154'),{avatarId:'a02',backgroundId:'b02'}));
 await assertSucceeds(set(ref(alice,'v9/shop/equipped/bank-50154'),{avatarId:'a02',backgroundId:'b08'}));
 await assertFails(set(ref(alice,'v9/shop/equipped/bank-50154'),{avatarId:'a02',backgroundId:'b12'}));
 await assertFails(set(ref(alice,'v9/shop/equipped/bank-50154'),{avatarId:'a02',backgroundId:'b13'}));
 await assertFails(set(ref(alice,'v9/shop/equipped/bank-50155'),{avatarId:'a01',backgroundId:'b01'}));
});
test('new paid avatar is equippable by its owner, but never by another student',async()=>{
 const alice=bank('50154'),bob=bank('50155');
 await assertSucceeds(set(ref(alice,'v9/shop/equipped/bank-50154'),{avatarId:'a21',backgroundId:'b00'}));
 await assertFails(set(ref(bob,'v9/shop/equipped/bank-50155'),{avatarId:'a21'}));
 await assertSucceeds(set(ref(alice,'v9/shop/equipped/bank-50154'),{avatarId:'a27'}));
 await assertSucceeds(set(ref(alice,'v9/shop/equipped/bank-50154'),{avatarId:'a28'}));
 await assertFails(set(ref(bob,'v9/shop/equipped/bank-50155'),{avatarId:'a28'}));
 await assertSucceeds(set(ref(alice,'v9/shop/equipped/bank-50154'),{avatarId:'a29'}));
 await assertSucceeds(set(ref(alice,'v9/shop/equipped/bank-50154'),{avatarId:'a38'}));
 await assertFails(set(ref(bob,'v9/shop/equipped/bank-50155'),{avatarId:'a29'}));
 await assertFails(set(ref(alice,'v9/shop/equipped/bank-50154'),{avatarId:'a39'}));
});
test('200-unit new avatar purchase requests are authorized but legacy free IDs never are',async()=>{
 await env.withSecurityRulesDisabled(async ctx=>set(ref(ctx.database(),'v9/shop/enabled'),true));
 const alice=bank('50154');
 await assertSucceeds(set(ref(alice,'v9/shop/requests/bank-50154/-NnewAvatarPrice200'),{itemId:'a21',createdAt:serverTimestamp()}));
 await assertFails(set(ref(alice,'v9/shop/requests/bank-50154/-NlegacyFreeAvatar'),{itemId:'a20',createdAt:serverTimestamp()}));
 await assertSucceeds(set(ref(alice,'v9/shop/requests/bank-50154/-NpremiumArcher27'),{itemId:'a27',createdAt:serverTimestamp()}));
 await assertSucceeds(set(ref(alice,'v9/shop/requests/bank-50154/-NpremiumGeneral28'),{itemId:'a28',createdAt:serverTimestamp()}));
 await assertSucceeds(set(ref(alice,'v9/shop/requests/bank-50154/-NillustratedBg300'),{itemId:'b08',createdAt:serverTimestamp()}));
 for(let i=13;i<=21;i++)await assertSucceeds(set(ref(alice,'v9/shop/requests/bank-50154/-NnewBg'+i+'test'),{itemId:'b'+i,createdAt:serverTimestamp()}));
 await assertFails(set(ref(alice,'v9/shop/requests/bank-50154/-NinvalidBgB22'),{itemId:'b100',createdAt:serverTimestamp()}));
 await assertFails(set(ref(alice,'v9/shop/requests/bank-50154/-NinjectedBg300'),{itemId:'b08',price:1,createdAt:serverTimestamp()}));
 await assertSucceeds(set(ref(alice,'v9/shop/requests/bank-50154/-NpremiumPanokseon31'),{itemId:'c31',createdAt:serverTimestamp()}));
 await assertSucceeds(set(ref(bank('50155'),'v9/shop/requests/bank-50155/-NpremiumTank35'),{itemId:'c35',createdAt:serverTimestamp()}));
 for(let i=36;i<=43;i++)await assertSucceeds(set(ref(alice,'v9/shop/requests/bank-50154/-NnewRide'+i+'test'),{itemId:'c'+i,createdAt:serverTimestamp()}));
 await assertFails(set(ref(alice,'v9/shop/requests/bank-50154/-NunpublishedCar44'),{itemId:'c44',createdAt:serverTimestamp()}));
 await assertFails(set(ref(alice,'v9/shop/requests/bank-50154/-NinvalidCar30'),{itemId:'c30',createdAt:serverTimestamp()}));
 await assertFails(set(ref(alice,'v9/shop/requests/bank-50154/-NinvalidCar36'),{itemId:'c00',createdAt:serverTimestamp()}));
 await assertFails(set(ref(alice,'v9/shop/requests/bank-50154/-NpriceInjectionCar31'),{itemId:'c31',price:1,createdAt:serverTimestamp()}));
 await assertFails(set(ref(guest(),'v9/shop/requests/bank-50154/-NguestCar31'),{itemId:'c31',createdAt:serverTimestamp()}));
 for(let i=29;i<=38;i++)await assertSucceeds(set(ref(alice,'v9/shop/requests/bank-50154/-NnewAvatar'+i+'test'),{itemId:'a'+i,createdAt:serverTimestamp()}));
 await assertFails(set(ref(alice,'v9/shop/requests/bank-50154/-NinvalidAvatar39'),{itemId:'a00',createdAt:serverTimestamp()}));
 await assertFails(set(ref(guest(),'v9/shop/requests/bank-50154/-NguestCannotBuy200'),{itemId:'a21',createdAt:serverTimestamp()}));
});
test('buyer cannot write any purchase request while the shop is disabled',async()=>{
 await assertFails(set(ref(bank('50154'),'v9/shop/requests/bank-50154/-N123456789012345'),{
  itemId:'b01',createdAt:Date.now()
 }));
});
test('shop-enabled request: only single own immutable request without client price',async()=>{
 await env.withSecurityRulesDisabled(async ctx=>
  set(ref(ctx.database(),'v9/shop/enabled'),true));
 const alice=bank('50154'),path='v9/shop/requests/bank-50154/-N123456789012345';
 await assertSucceeds(set(ref(alice,path),{itemId:'b02',createdAt:serverTimestamp()}));
 await assertSucceeds(get(ref(alice,path)));
 await assertFails(set(ref(alice,path),{itemId:'a02',createdAt:Date.now()}));
 await assertFails(update(ref(alice,path),{status:'completed'}));
 await assertFails(set(ref(bank('50155'),path),{itemId:'a02',createdAt:Date.now()}));
});
test('reject client-selected price, extraneous keys, invalid item ID, malformed request ID and stale timestamp',async()=>{
 await env.withSecurityRulesDisabled(async ctx=>
  set(ref(ctx.database(),'v9/shop/enabled'),true));
 const alice=bank('50154');
 const r='v9/shop/requests/bank-50154/';
 const requests=[
  ['-N123456789012345',{itemId:'b02',createdAt:Date.now(),price:1}],
  ['-N123456789012346',{itemId:'b03',createdAt:Date.now(),extra:'x'}],
  ['-N123456789012347',{itemId:'../b02',createdAt:Date.now()}],
  ['x',{itemId:'a02',createdAt:Date.now()}],
  ['-N123456789012348',{itemId:'b02',createdAt:Date.now()-3*60*60*1000}],
 ];
 for(const [requestId,value] of requests)
  await assertFails(set(ref(alice,r+requestId),value));
});
test('free legacy avatar may not be purchased and background requests require authenticated owner',async()=>{
 await env.withSecurityRulesDisabled(async ctx=>set(ref(ctx.database(),'v9/shop/enabled'),true));
 await assertFails(set(ref(bank('50154'),'v9/shop/requests/bank-50154/-N123456789012350'),{itemId:'a02',createdAt:Date.now()}));
 await assertFails(set(ref(guest(),'v9/shop/requests/bank-50154/-N123456789012351'),{itemId:'b02',createdAt:Date.now()}));
});

test('room member background can only be an owned pastel or free default',async()=>{
 await env.withSecurityRulesDisabled(async ctx=>set(ref(ctx.database(),'v2/rooms/123456'),{
   meta:{state:'lobby',mode:'classic',hostUid:JSON.parse(rules).rules.v2.versionCheck['.read'].split("auth.uid === '")[1]?.split("'")[0]},
   nameClaims:{Alice:'bank-50154',Guest:'guest-test'},
   members:{
     'bank-50154':{profile:{name:'Alice',joinedAt:Date.now(),avatarId:'a01'}},
     'guest-test':{profile:{name:'Guest',joinedAt:Date.now(),avatarId:'a01'}}
   }
 }));
 const own=ref(bank('50154'),'v2/rooms/123456/members/bank-50154/profile');
 await assertSucceeds(update(own,{avatarId:'a21'}));
 await assertSucceeds(update(own,{avatarId:'a27'}));
 await assertSucceeds(update(own,{avatarId:'a28'}));
 await assertSucceeds(update(own,{avatarId:'a29'}));
 await assertSucceeds(update(own,{avatarId:'a38'}));
 await assertFails(update(own,{avatarId:'a30'}));
 await assertSucceeds(update(own,{avatarId:'a01'}));
 await assertSucceeds(update(own,{backgroundId:'b01'}));
 await assertSucceeds(update(own,{backgroundId:'b00'}));
 await assertFails(update(own,{backgroundId:'b02'}));
 await assertSucceeds(update(own,{backgroundId:'b08'}));
 await assertFails(update(own,{backgroundId:'b12'}));
 await assertFails(update(own,{backgroundId:'b13'}));
 await env.withSecurityRulesDisabled(async ctx=>set(ref(ctx.database(),'v9/shop/owned/bank-50154/b21'),true));
 await assertSucceeds(update(own,{backgroundId:'b21'}));
 await assertFails(update(own,{backgroundId:'b22'}));
 const other=ref(bank('50155'),'v2/rooms/123456/members/bank-50154/profile');
 await assertFails(update(other,{backgroundId:'b01'}));
 const anon=ref(guest(),'v2/rooms/123456/members/guest-test/profile');
 await assertSucceeds(update(anon,{backgroundId:'b00'}));
 await assertFails(update(anon,{backgroundId:'b01'}));
});

test('existing bank custom-token login probe remains accessible, but other providers cannot impersonate',async()=>{
 await assertSucceeds(get(ref(bank('50154'),'v8/bankStudentCheck')));
 await assertFails(get(ref(google(),'v8/bankStudentCheck')));
 await assertSucceeds(get(ref(guest(),'v8/bankLoginReady')));
});

test('premium racing car claims require verified bank ownership, while legacy 01 stays free',async()=>{
 const now=Date.now();
 await env.withSecurityRulesDisabled(async ctx=>{
  const db=ctx.database();
  await set(ref(db,'v2/rooms/654321'),{
   meta:{mode:'racing',state:'lobby'},
   members:{
    'bank-50154':{profile:{name:'보유자',avatarId:'a01',joinedAt:now}},
    'bank-50155':{profile:{name:'미보유자',avatarId:'a01',joinedAt:now}},
    'guest-test':{profile:{name:'비회원',avatarId:'a01',joinedAt:now}}
   }
  });
  await set(ref(db,'v6/public/654321'),{state:'lobby',finishMeters:40});
 });
 const request=(uid,db,id,num)=>set(ref(db,'v6/carRequests/654321/'+uid),{
  seq:now+num,action:'claim',carId:id,at:serverTimestamp()
 });
 await assertSucceeds(request('bank-50154',bank('50154'),'31',1));
 await assertFails(request('bank-50155',bank('50155'),'31',2));
 await assertFails(request('guest-test',guest(),'31',3));
 await assertSucceeds(request('bank-50155',bank('50155'),'01',4));
 await assertSucceeds(request('guest-test',guest(),'02',5));
 for(let i=36;i<=43;i++)await assertFails(request('bank-50154',bank('50154'),String(i),i));
 await env.withSecurityRulesDisabled(async ctx=>{
  for(let i=36;i<=43;i++)await set(ref(ctx.database(),'v9/shop/owned/bank-50154/c'+i),true);
 });
 for(let i=36;i<=43;i++){
  await assertSucceeds(request('bank-50154',bank('50154'),String(i),i+100));
  await assertFails(request('bank-50155',bank('50155'),String(i),i+100));
  await assertFails(request('guest-test',guest(),String(i),i+100));
 }
 await env.withSecurityRulesDisabled(async ctx=>set(ref(ctx.database(),'v9/shop/catalog/c43'),null));
 await assertFails(request('bank-50154',bank('50154'),'43',200));
});

test('future SKU can be purchased and equipped without changing rules; unpublished and wrong category denied',async()=>{
 const alice=bank('50154'),bob=bank('50155');
 const prefix='v9/shop/requests/bank-50154/';
 await env.withSecurityRulesDisabled(async ctx=>{
  const db=ctx.database();
  await set(ref(db,'v9/shop/enabled'),true);
  for(const id of ['a97','b98','c98'])await set(ref(db,'v9/shop/catalog/'+id),null);
  await set(ref(db,'v9/shop/catalog/a99'),{id:'a99',name:'future',category:'avatar',price:450});
  await set(ref(db,'v9/shop/catalog/b99'),{id:'b99',name:'future',category:'background',price:350});
  await set(ref(db,'v9/shop/catalog/c99'),{id:'c99',name:'future',category:'car',price:400});
  await set(ref(db,'v9/shop/catalog/a98'),{id:'a98',name:'wrong',category:'background',price:100});
  await set(ref(db,'v9/shop/owned/bank-50154/a99'),true);
  await set(ref(db,'v9/shop/owned/bank-50154/b99'),true);
  await set(ref(db,'v9/shop/owned/bank-50154/a97'),true);
 });
 for(const id of ['a99','b99','c99'])await assertSucceeds(set(ref(alice,prefix+'-Nfuture'+id+'test'),{itemId:id,createdAt:serverTimestamp()}));
 for(const id of ['a97','a98','b98','c98'])await assertFails(set(ref(alice,prefix+'-Ninvalid'+id+'test'),{itemId:id,createdAt:serverTimestamp()}));
 await assertSucceeds(set(ref(alice,'v9/shop/equipped/bank-50154'),{avatarId:'a99',backgroundId:'b99'}));
 await assertFails(set(ref(alice,'v9/shop/equipped/bank-50154'),{avatarId:'a97'}));
 await assertFails(set(ref(bob,'v9/shop/equipped/bank-50155'),{avatarId:'a99'}));
});

test('lobby avatar equip updates both owned equipment and existing profile atomically, preserving background and presence',async()=>{
 const uid='bank-50154',code='123456',profile='v2/rooms/'+code+'/members/'+uid+'/profile',equipment='v9/shop/equipped/'+uid;
 await env.withSecurityRulesDisabled(async ctx=>{
  const db=ctx.database();
  await set(ref(db,'v2/rooms/'+code),{
   meta:{state:'lobby',mode:'classic',hostUid:JSON.parse(rules).rules.v2.versionCheck['.read'].split("auth.uid === '")[1]?.split("'")[0]},
   nameClaims:{Alice:uid},
   members:{[uid]:{profile:{name:'Alice',joinedAt:123,avatarId:'a01',backgroundId:'b01'},connections:{session1:{at:123,clientBuild:639}}}}
  });
  await set(ref(db,equipment),{avatarId:'a01',backgroundId:'b01'});
  await set(ref(db,'v9/shop/enabled'),true);
 });
 const alice=bank('50154'),changes=id=>({[equipment+'/avatarId']:id,[profile+'/avatarId']:id});
 await assertSucceeds(update(ref(alice),changes('a38')));
 await assertFails(update(ref(alice),changes('a30')));
 assert.equal((await get(ref(alice,profile+'/avatarId'))).val(),'a38');
 assert.equal((await get(ref(alice,equipment+'/avatarId'))).val(),'a38');
 assert.equal((await get(ref(alice,equipment+'/backgroundId'))).val(),'b01');
 assert.equal((await get(ref(alice,profile+'/backgroundId'))).val(),'b01');
 assert.equal((await get(ref(alice,profile+'/name'))).val(),'Alice');
 await env.withSecurityRulesDisabled(async ctx=>{
  const db=ctx.database();
  assert.equal((await get(ref(db,'v2/rooms/'+code+'/members/'+uid+'/connections/session1/at'))).val(),123);
  await set(ref(db,'v9/shop/owned/'+uid+'/a30'),true);
 });
 await assertSucceeds(update(ref(alice),changes('a30')));
 await env.withSecurityRulesDisabled(async ctx=>set(ref(ctx.database(),'v9/shop/enabled'),false));
 await assertSucceeds(update(ref(alice),changes('a21')));
 await assertFails(update(ref(bank('50155')),changes('a38')));
 // An expelled student must not recreate their profile with an avatar update.
 await env.withSecurityRulesDisabled(async ctx=>set(ref(ctx.database(),'v2/rooms/'+code+'/members/'+uid),null));
 await assertFails(update(ref(alice),changes('a38')));
 assert.equal((await get(ref(alice,equipment+'/avatarId'))).val(),'a21');
});


test('lobby background equip atomically updates only owned background without changing avatar or presence',async()=>{
 const uid='bank-50154',code='123456',profile='v2/rooms/'+code+'/members/'+uid+'/profile',equipment='v9/shop/equipped/'+uid;
 await env.withSecurityRulesDisabled(async ctx=>{
  const db=ctx.database();
  await set(ref(db,'v2/rooms/'+code),{
   meta:{state:'lobby',mode:'classic',hostUid:JSON.parse(rules).rules.v2.versionCheck['.read'].split("auth.uid === '")[1]?.split("'")[0]},
   nameClaims:{Alice:uid},
   members:{[uid]:{profile:{name:'Alice',joinedAt:123,avatarId:'a21',backgroundId:'b01'},connections:{session1:{at:123,clientBuild:639}}}}
  });
  await set(ref(db,equipment),{avatarId:'a21',backgroundId:'b01'});
 });
 const alice=bank('50154'),changes=id=>({[equipment+'/backgroundId']:id,[profile+'/backgroundId']:id});
 await assertSucceeds(update(ref(alice),changes('b08')));
 await assertFails(update(ref(alice),changes('b02')));
 await assertFails(update(ref(alice),changes('a21')));
 assert.equal((await get(ref(alice,profile+'/backgroundId'))).val(),'b08');
 assert.equal((await get(ref(alice,equipment+'/backgroundId'))).val(),'b08');
 assert.equal((await get(ref(alice,profile+'/avatarId'))).val(),'a21');
 assert.equal((await get(ref(alice,equipment+'/avatarId'))).val(),'a21');
 assert.equal((await get(ref(alice,profile+'/name'))).val(),'Alice');
 await env.withSecurityRulesDisabled(async ctx=>{
  const db=ctx.database();
  assert.equal((await get(ref(db,'v2/rooms/'+code+'/members/'+uid+'/connections/session1/at'))).val(),123);
  await set(ref(db,'v9/shop/owned/'+uid+'/b21'),true);
 });
 await assertSucceeds(update(ref(alice),changes('b21')));
 await assertSucceeds(update(ref(alice),changes('b00')));
 await assertFails(update(ref(bank('50155')),changes('b08')));
 await assertFails(update(ref(guest()),changes('b08')));
 await env.withSecurityRulesDisabled(async ctx=>set(ref(ctx.database(),'v2/rooms/'+code+'/members/'+uid),null));
 await assertFails(update(ref(alice),changes('b08')));
 assert.equal((await get(ref(alice,equipment+'/backgroundId'))).val(),'b00');
});

test('four wuxia avatars can be requested and only owned ones equipped',async()=>{
 const alice=bank('50154'),bob=bank('50155');
 await env.withSecurityRulesDisabled(async ctx=>set(ref(ctx.database(),'v9/shop/enabled'),true));
 for(const id of ['a48','a49','a50','a51']){
  await assertSucceeds(set(ref(alice,'v9/shop/requests/bank-50154/-NwuxiaAvatar'+id+'test'),{itemId:id,createdAt:serverTimestamp()}));
  await assertFails(set(ref(alice,'v9/shop/equipped/bank-50154/avatarId'),id));
  await env.withSecurityRulesDisabled(async ctx=>set(ref(ctx.database(),'v9/shop/owned/bank-50154/'+id),true));
  await assertSucceeds(set(ref(alice,'v9/shop/equipped/bank-50154/avatarId'),id));
  await assertFails(set(ref(bob,'v9/shop/equipped/bank-50155/avatarId'),id));
 }
});

test('wuxia and western backgrounds can be requested and only owned ones equipped',async()=>{
 const alice=bank('50154'),bob=bank('50155');
 await env.withSecurityRulesDisabled(async ctx=>set(ref(ctx.database(),'v9/shop/enabled'),true));
 for(const id of ['b22','b23','b24','b25','b26','b27','b28','b29','b30','b31','b32','b33']){
  await assertSucceeds(set(ref(alice,'v9/shop/requests/bank-50154/-NwuxiaBg'+id+'test'),{itemId:id,createdAt:serverTimestamp()}));
  await assertFails(set(ref(alice,'v9/shop/equipped/bank-50154/backgroundId'),id));
  await env.withSecurityRulesDisabled(async ctx=>set(ref(ctx.database(),'v9/shop/owned/bank-50154/'+id),true));
  await assertSucceeds(set(ref(alice,'v9/shop/equipped/bank-50154/backgroundId'),id));
  await assertFails(set(ref(bob,'v9/shop/equipped/bank-50155/backgroundId'),id));
 }
});

import {readFileSync} from 'node:fs';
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
   catalog:{a01:{name:'우주 탐험가',price:0},a21:{name:'포졸',category:'avatar',price:200},a27:{name:'조선 궁수',category:'avatar',price:200},a28:{name:'조선 장수',category:'avatar',price:200},b01:{name:'파스텔 민트',category:'background',price:100},b02:{name:'파스텔 하늘',category:'background',price:100}},
   balances:{'bank-50154':{balance:500},'bank-50155':{balance:750}},
   owned:{'bank-50154':{a01:true,a02:true,a21:true,a27:true,a28:true,b01:true,c31:true,c35:true},'bank-50155':{a01:true}},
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
 await assertFails(set(ref(alice,'v9/shop/equipped/bank-50154'),{avatarId:'a02',backgroundId:'b08'}));
 await assertFails(set(ref(alice,'v9/shop/equipped/bank-50155'),{avatarId:'a01',backgroundId:'b01'}));
});
test('new paid avatar is equippable by its owner, but never by another student',async()=>{
 const alice=bank('50154'),bob=bank('50155');
 await assertSucceeds(set(ref(alice,'v9/shop/equipped/bank-50154'),{avatarId:'a21',backgroundId:'b00'}));
 await assertFails(set(ref(bob,'v9/shop/equipped/bank-50155'),{avatarId:'a21'}));
 await assertSucceeds(set(ref(alice,'v9/shop/equipped/bank-50154'),{avatarId:'a27'}));
 await assertSucceeds(set(ref(alice,'v9/shop/equipped/bank-50154'),{avatarId:'a28'}));
 await assertFails(set(ref(bob,'v9/shop/equipped/bank-50155'),{avatarId:'a28'}));
 await assertFails(set(ref(alice,'v9/shop/equipped/bank-50154'),{avatarId:'a29'}));
});
test('200-unit new avatar purchase requests are authorized but legacy free IDs never are',async()=>{
 await env.withSecurityRulesDisabled(async ctx=>set(ref(ctx.database(),'v9/shop/enabled'),true));
 const alice=bank('50154');
 await assertSucceeds(set(ref(alice,'v9/shop/requests/bank-50154/-NnewAvatarPrice200'),{itemId:'a21',createdAt:serverTimestamp()}));
 await assertFails(set(ref(alice,'v9/shop/requests/bank-50154/-NlegacyFreeAvatar'),{itemId:'a20',createdAt:serverTimestamp()}));
 await assertSucceeds(set(ref(alice,'v9/shop/requests/bank-50154/-NpremiumArcher27'),{itemId:'a27',createdAt:serverTimestamp()}));
 await assertSucceeds(set(ref(alice,'v9/shop/requests/bank-50154/-NpremiumGeneral28'),{itemId:'a28',createdAt:serverTimestamp()}));
 await assertFails(set(ref(alice,'v9/shop/requests/bank-50154/-NinvalidAvatar29'),{itemId:'a29',createdAt:serverTimestamp()}));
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
 await assertSucceeds(update(own,{avatarId:'a01'}));
 await assertSucceeds(update(own,{backgroundId:'b01'}));
 await assertSucceeds(update(own,{backgroundId:'b00'}));
 await assertFails(update(own,{backgroundId:'b02'}));
 await assertFails(update(own,{backgroundId:'b08'}));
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

test('racing free 01-30 works for guests; premium 31-35 needs verified bank ownership',async()=>{
 const teacherUid=JSON.parse(rules).rules.v2.versionCheck['.read'].split("auth.uid === '")[1]?.split("'")[0];
 await env.withSecurityRulesDisabled(async ctx=>{
  const db=ctx.database(),code='123456';
  await set(ref(db,'v2/rooms/'+code),{
   meta:{state:'lobby',mode:'racing',hostUid:teacherUid},
   nameClaims:{Alice:'bank-50154',Bob:'bank-50155',Guest:'guest-test'},
   members:{
    'bank-50154':{profile:{name:'Alice',joinedAt:Date.now(),avatarId:'a01'}},
    'bank-50155':{profile:{name:'Bob',joinedAt:Date.now(),avatarId:'a01'}},
    'guest-test':{profile:{name:'Guest',joinedAt:Date.now(),avatarId:'a01'}}
   }
  });
  await set(ref(db,'v6/public/'+code),{state:'lobby',finishMeters:20});
 });
 let seq=0;
 const submit=(who,key,carId)=>set(ref(who,'v6/carRequests/123456/'+key),{seq:++seq,action:'claim',carId,at:serverTimestamp()});
 // No one is allowed to claim an asset just because it is present in the gallery.
 for(const carId of ['31','32','35'])await assertFails(submit(guest(),'guest-test',carId));
 await assertFails(submit(bank('50155'),'bank-50155','31'));
 await assertFails(submit(bank('50154'),'bank-50154','32'));
 for(const carId of ['31','35'])await assertSucceeds(submit(bank('50154'),'bank-50154',carId));
 await assertSucceeds(submit(guest(),'guest-test','01'));
 await assertSucceeds(submit(bank('50155'),'bank-50155','30'));
 await assertFails(submit(bank('50154'),'bank-50154','36'));
});

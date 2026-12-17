// Purplekit avatar shop, all user interaction stays on GitHub Pages.
// The bank server alone decides purchase prices and appends transactions.
import {auth,db,isConfigured,formatError} from './firebase.js';
import {AVATARS,createAvatarImage} from './avatars.js?v=avatars38';
import {STARTER_CARS,BACKGROUND_PRESETS,validBackgroundId,applyCardBackground} from './shop-catalog-presets.js?v=bg21';
import {PREMIUM_RIDES,racingRideImage} from './premium-racing-rides.js?v=build639';
import {getIdTokenResult,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-auth.js';
import {ref,onValue,push,set,serverTimestamp} from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-database.js';

const $=id=>document.getElementById(id);
const state={uid:'',enabled:false,catalog:{},owned:{},equipped:{},balance:null,orders:{},category:'avatar',tab:'store',subs:[]};
const say=(text,kind='')=>{$('shop-status').textContent=text;$('shop-status').dataset.kind=kind;};
const fmt=n=>Number.isFinite(Number(n))?Number(n).toLocaleString('ko-KR')+'원':'—';
const itemList=()=>AVATARS.map(a=>state.catalog[a.id]?{...a,...state.catalog[a.id]}:{...a,price:a.price??null});
function setShopReady(ready){
 $('shop-locked').hidden=ready;
 $('shop-main').hidden=!ready;
}
function stop(){
 state.subs.forEach(unsub=>unsub());state.subs=[];
 state.uid='';state.catalog={};state.owned={};state.balance=null;
 state.orders={};state.equipped={};state.enabled=false;
}
let spritePromise=null;
async function loadCarSprites(){
 if(spritePromise)return spritePromise;
 spritePromise=(async()=>{
  for(let part=1;part<=3;part++){
   const first=1+(part-1)*10;
   if(window.RACING_SPRITES?.[first])continue;
   await new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='racing-assets/part'+part+'.js';
    script.onload=resolve;
    script.onerror=()=>reject(new Error('레이싱 차량 이미지를 읽지 못했습니다.'));
    document.head.append(script);
   });
  }
 })().then(()=>render()).catch(error=>{spritePromise=null;say(formatError(error),'error');});
 return spritePromise;
}
function changeCategory(category){
 if(!['avatar','car','background'].includes(category))return;
 state.category=category;
 for(const button of document.querySelectorAll('[data-shop-category]')){
  const chosen=button.dataset.shopCategory===category;
  button.classList.toggle('selected',chosen);
  button.setAttribute('aria-pressed',String(chosen));
 }
 render();
 if(category==='car')void loadCarSprites();
}
for(const button of document.querySelectorAll('[data-shop-category]')){
 button.addEventListener('click',()=>changeCategory(button.dataset.shopCategory));
}
function changeTab(tab){
 state.tab=tab==='owned'?'owned':'store';
 $('shop-tab-store').classList.toggle('selected',state.tab==='store');
 $('shop-tab-owned').classList.toggle('selected',state.tab==='owned');
 render();
}
$('shop-tab-store').addEventListener('click',()=>changeTab('store'));
$('shop-tab-owned').addEventListener('click',()=>changeTab('owned'));
function avatarCard(item){
 const id=String(item.id);
 const owned=state.owned[id]===true||id==='a01';
 const active=state.equipped.avatarId===id;
 const box=document.createElement('article');box.className='shop-item';
 const image=document.createElement('div');image.className='shop-image';image.append(createAvatarImage(id,{size:'lg'}));
 const name=document.createElement('h3');name.textContent=item.name;
 const data=document.createElement('div');data.className='shop-item-details';
 const price=document.createElement('span');price.className='shop-price';
 price.textContent=item.price===null?'가격 준비 중':item.price===0?'기본 무료':fmt(item.price);
 const label=document.createElement('span');label.className='shop-owned';label.textContent=owned?'보유함':'';
 data.append(price,label);
 const action=document.createElement('button');action.type='button';
 if(active){action.textContent='현재 장착 중';action.disabled=true;action.className='secondary';}
 else if(owned){
   action.textContent='이 캐릭터 장착';action.className='secondary';
   // Equipping an already-owned avatar does not debit the bank and remains
   // available during the payment-disabled preview rollout.
   action.addEventListener('click',()=>void equip(id,action));
 }else{
   const pending=Object.values(state.orders).some(o=>o.itemId===id&&!o.status);
   const premium=/^a(2[1-9]|3[0-8])$/.test(id);
   const registered=premium&&state.catalog[id]?.category==='avatar'&&state.catalog[id]?.price===200;
   const balanceReady=state.balance!==null&&Number.isSafeInteger(Number(state.balance.balance));
   const sufficient=balanceReady&&Number(state.balance.balance)>=200;
   action.textContent=pending?'결제 처리 중…'
     :!registered||!state.enabled?'200원 · 구매 준비 중'
     :!balanceReady?'은행 잔액 동기화 대기'
     :!sufficient?'잔액 부족':'200원 · 구매하기';
   action.disabled=!premium||!registered||!state.enabled||pending||!sufficient;
   action.addEventListener('click',()=>void buy(id,item,action));
 }
 box.append(image,name,data,action);return box;
}
function carCard(car){
 const box=document.createElement('article');box.className='shop-item shop-car-item';
 const image=document.createElement('div');image.className='shop-image shop-car-image';
 const src=racingRideImage(car.sprite);
 if(src){
  const img=document.createElement('img');img.className='shop-car-sprite';img.src=src;
  img.alt=car.name+' 탈것';img.loading='lazy';image.append(img);
 }else{
  const placeholder=document.createElement('span');placeholder.className='shop-car-placeholder';
  placeholder.textContent='🏎️';placeholder.setAttribute('aria-hidden','true');image.append(placeholder);
 }
 const name=document.createElement('h3');name.textContent=String(car.sprite).padStart(2,'0')+' · '+car.name;
 const details=document.createElement('div');details.className='shop-item-details';
 const price=document.createElement('span');price.className='shop-price';
 price.textContent=car.starter?'기존 기본 제공':fmt(car.price);
 const owned=car.starter||state.owned[car.id]===true;
 const registered=!car.starter&&/^c3[1-5]$/.test(car.id)
   &&state.catalog[car.id]?.category==='car'&&state.catalog[car.id]?.price===200;
 const badge=document.createElement('span');
 badge.className='shop-owned'+(owned?'':registered&&state.enabled?' shop-available':' shop-coming');
 badge.textContent=owned?'보유함':registered&&state.enabled?'구매 가능':'판매 준비 중';
 details.append(price,badge);
 if(owned){
   const action=document.createElement('a');action.className='shop-action-link';
   action.href='join.html';action.textContent='레이싱 대기실에서 선택';
   box.append(image,name,details,action);
 }else{
   const action=document.createElement('button');action.type='button';action.className='secondary';
   const pending=Object.values(state.orders).some(o=>o.itemId===car.id&&!o.status);
   const balanceReady=state.balance!==null&&Number.isSafeInteger(Number(state.balance.balance));
   const sufficient=balanceReady&&Number(state.balance.balance)>=200;
   action.textContent=pending?'결제 처리 중…'
     :!registered||!state.enabled?'200원 · 구매 준비 중'
     :!balanceReady?'은행 잔액 동기화 대기'
     :!sufficient?'잔액 부족':'200원 · 구매하기';
   action.disabled=!registered||!state.enabled||pending||!sufficient;
   // Keep non-purchasable buttons muted, but use the same vivid primary
   // purple as avatar purchases whenever this ride can actually be bought.
   action.className=action.disabled?'secondary':'';
   action.addEventListener('click',()=>void buy(car.id,car,action));
   box.append(image,name,details,action);
 }
 return box;
}
function backgroundCard(item){
 const box=document.createElement('article');box.className='shop-item shop-background-item';
 const image=document.createElement('div');image.className='shop-image';
 const preview=document.createElement('div');preview.className='shop-background-preview';
 // Same approved paint as the live waiting-room card; transparent PNG above it.
 if(item.id==='b00')preview.style.background='linear-gradient(135deg,'+item.colors.join(',')+')';
 else applyCardBackground(preview,item.id);
 if(item.finish==='illustration')preview.classList.add('shop-illustrated-preview');
 const avatar=createAvatarImage('a01',{size:'sm',decorative:true});
 const example=document.createElement('span');example.textContent='내 이름';
 preview.append(avatar,example);image.append(preview);
 const name=document.createElement('h3');name.textContent=item.name;
 const details=document.createElement('div');details.className='shop-item-details';
 const price=document.createElement('span');price.className='shop-price';
 price.textContent=item.starter?'기본 무료':fmt(item.price);
 const owned=document.createElement('span');owned.className='shop-owned';
 const isOwned=item.starter||state.owned[item.id]===true;
 const active=(state.equipped.backgroundId||'b00')===item.id;
 const registered=!item.starter&&state.catalog[item.id]?.category==='background'&&state.catalog[item.id]?.price===item.price;
 owned.className='shop-owned'+(isOwned?'':state.enabled&&registered?' shop-available':' shop-coming');
 owned.textContent=isOwned?'보유함':state.enabled&&registered?'구매 가능':'판매 준비 중';
 details.append(price,owned);
 const action=document.createElement('button');action.type='button';action.className='secondary';
 if(active){action.textContent='현재 장착 중';action.disabled=true;}
 else if(isOwned){
  action.textContent='이 배경 장착';
  action.addEventListener('click',()=>void equipBackground(item.id,action));
 }else{
  const pending=Object.values(state.orders).some(o=>o.itemId===item.id&&!o.status);
  const balanceReady=state.balance!==null&&Number.isSafeInteger(Number(state.balance.balance));
  const sufficient=balanceReady&&Number(state.balance.balance)>=item.price;
  action.textContent=pending?'결제 처리 중…'
    :!state.enabled||!registered?fmt(item.price)+' · 구매 준비 중'
    :!balanceReady?'은행 잔액 동기화 대기'
    :!sufficient?'잔액 부족':fmt(item.price)+' · 구매하기';
  action.disabled=!state.enabled||!registered||pending||!sufficient;
  action.className=action.disabled?'secondary':'';
  action.addEventListener('click',()=>void buy(item.id,item,action));
 }
 box.append(image,name,details,action);
 return box;
}
function render(){
 const visible=state.category==='avatar'
  ? itemList().filter(item=>state.tab!=='owned'||state.owned[item.id]===true||item.id==='a01')
  : state.category==='car'?[...STARTER_CARS,...PREMIUM_RIDES].filter(item=>state.tab!=='owned'||item.starter||state.owned[item.id]===true)
  : BACKGROUND_PRESETS.filter(item=>state.tab!=='owned'||item.starter||state.owned[item.id]===true);
 const ownedCount=state.category==='avatar'
  ? itemList().filter(item=>state.owned[item.id]===true||item.id==='a01').length
  : state.category==='car'?STARTER_CARS.length+PREMIUM_RIDES.filter(item=>state.owned[item.id]===true).length:BACKGROUND_PRESETS.filter(item=>item.starter||state.owned[item.id]===true).length;
 $('shop-owned-count').textContent='('+ownedCount+')';
 $('shop-balance').textContent=state.balance===null?'—':fmt(state.balance.balance);
 $('shop-wallet-time').textContent=state.balance?.updatedAt?
   '최근 동기화 '+new Date(state.balance.updatedAt).toLocaleTimeString('ko-KR'):'은행 잔액 동기화 대기';
 $('shop-help').textContent=state.category==='avatar'
   ? (state.enabled
       ? '기존 캐릭터 20종은 기본 소유입니다. 조선 캐릭터 8종은 각 200원이며, 상품 서버 등록이 끝나면 구매할 수 있습니다.'
       : '기존 캐릭터 20종은 기본 제공됩니다. 내 보관함에서 캐릭터를 장착할 수 있고, 상점 구매는 현재 비활성화되어 있습니다.')
   : state.category==='car'
       ? '기존 레이싱 탈것 30종은 무료입니다. 신규 탈것 5종은 각 200원이며, 학급은행 서버 상품 목록에 등록되면 구매할 수 있습니다.'
       : (state.enabled?'기본 배경은 무료, 무늬 없는 파스텔 배경 7종은 각 100원, 조선 그림 배경 5종은 각 300원입니다. 구매 승인은 학급은행 서버에서 처리됩니다.':'기본 배경은 무료입니다. 무늬 없는 파스텔 배경 7종은 각 100원, 조선 그림 배경 5종은 각 300원이며, 현재 구매는 비활성화되어 있습니다. 기존 보유 배경은 장착할 수 있습니다.');
 const grid=$('shop-catalog');grid.replaceChildren();
 if(!visible.length){
  const empty=document.createElement('p');empty.textContent='이 분류에서 보유한 상품이 없습니다.';grid.append(empty);
 }else for(const item of visible){
  grid.append(state.category==='avatar'?avatarCard(item):state.category==='car'?carCard(item):backgroundCard(item));
 }
 $('shop-orders-panel').hidden=false;
 const orders=$('shop-orders');orders.replaceChildren();
 const list=Object.entries(state.orders||{}).map(([id,row])=>({id,...row})).sort((a,b)=>(b.createdAt||0)-(a.createdAt||0)).slice(0,7);
 if(!list.length){orders.textContent='아직 구매 요청이 없습니다.';return;}
 for(const o of list){
   const row=document.createElement('div');row.className='shop-order';
   const title=document.createElement('span');title.textContent=(state.catalog[o.itemId]?.name||o.itemId||'캐릭터')+' · '+(o.status==='completed'?'구매 완료':o.status==='rejected'?'구매 거절':'처리 대기');
   const value=document.createElement('span');value.textContent=o.status==='completed'?'−'+fmt(o.price):o.status==='rejected'?(o.reason||'확인 필요'):'선생님 상점 서버에서 처리 중';
   row.append(title,value);orders.append(row);
 }
}
async function buy(id,item,button){
 if(!state.uid||!state.enabled||state.owned[id]||!Number.isSafeInteger(Number(item.price)))return;
 // Do not let the browser's decorative preview price substitute for the
 // authenticated server catalog price and category.
 const approved=state.catalog[id];
 const isPastel=/^b0[1-7]$/.test(id)&&approved?.category==='background'&&approved.price===100&&item.price===100;
 const isIllustrated=/^b(0[8-9]|1[0-9]|2[01])$/.test(id)&&approved?.category==='background'&&approved.price===300&&item.price===300;
 const isJoseon=/^a(2[1-9]|3[0-8])$/.test(id)&&approved?.category==='avatar'&&approved.price===200&&item.price===200;
 const isCar=/^c3[1-5]$/.test(id)&&approved?.category==='car'&&approved.price===200&&item.price===200;
 if(!isPastel&&!isIllustrated&&!isJoseon&&!isCar)return;
 if(!confirm(item.name+'을(를) '+fmt(item.price)+'에 구매하시겠습니까?\n학급은행 잔액에서 차감됩니다.'))return;
 button.disabled=true;
 try{
   const newRef=push(ref(db,'v9/shop/requests/'+state.uid));
   await set(newRef,{itemId:id,createdAt:serverTimestamp()});
   say('구매 요청을 접수했습니다. 은행 원장 처리 후 보관함에 자동 반영됩니다.','success');
 }catch(e){say('구매 요청 실패: '+formatError(e),'error');}
 finally{render();}
}
async function equipBackground(id,button){
 if(!state.uid||!validBackgroundId(id)||(id!=='b00'&&state.owned[id]!==true))return;
 button.disabled=true;
 try{
   const avatarId=state.equipped.avatarId||'a01';
   if(state.owned[avatarId]!==true)throw new Error('현재 장착한 캐릭터 보유권을 확인해 주세요.');
   await set(ref(db,'v9/shop/equipped/'+state.uid),{avatarId,backgroundId:id});
   say('배경 장착 저장 완료! 다음 게임방에 입장하면 대기실에도 적용됩니다.','success');
 }catch(e){say('배경 장착 실패: '+formatError(e),'error');}
 finally{render();}
}
async function equip(id,button){
 if(!state.uid||!state.owned[id]&&! (id==='a01'))return;
 button.disabled=true;
 try{
   await set(ref(db,'v9/shop/equipped/'+state.uid),state.enabled?{avatarId:id,backgroundId:state.equipped.backgroundId||'b00'}:{avatarId:id});
   say('장착 저장 완료! 다음 게임방 입장에서 이 캐릭터를 사용합니다.','success');
 }catch(e){say('장착 실패: '+formatError(e),'error');}
 finally{render();}
}
function watch(uid){
 const watchers={
   'v9/shop/catalog':x=>{state.catalog=x||{};render();},
   'v9/shop/enabled':x=>{state.enabled=x===true;render();},
   ['v9/shop/owned/'+uid]:x=>{state.owned=x||{};render();},
   ['v9/shop/equipped/'+uid]:x=>{state.equipped=x||{};render();},
   ['v9/shop/balances/'+uid]:x=>{state.balance=x||null;render();},
   ['v9/shop/requests/'+uid]:x=>{state.orders=x||{};render();}
 };
 for(const [path,update] of Object.entries(watchers)){
   state.subs.push(onValue(ref(db,path),snap=>update(snap.val()),error=>say('상점 데이터 조회 실패: '+formatError(error),'error')));
 }
 say('학급은행 계정 인증 완료. 상점과 보관함을 확인할 수 있습니다.','success');
}
if(!isConfigured){setShopReady(false);say('Firebase 연결 설정을 확인해 주세요.','error');}
else onAuthStateChanged(auth,async user=>{
 stop();
 if(!user){setShopReady(false);say('학급은행 학생 계정으로 로그인해 주세요.');return;}
 try{
   const token=await getIdTokenResult(user);
   if(!/^bank-501\d{2}$/.test(user.uid)||token.signInProvider!=='custom'||token.claims.bankStudent!==true||String(token.claims.bankAccountId)!==user.uid.slice(5)){
     setShopReady(false);say('상점은 학급은행 학생 계정으로 로그인한 경우에만 이용할 수 있습니다.');return;
   }
   state.uid=user.uid;setShopReady(true);watch(user.uid);
 }catch(e){setShopReady(false);say(formatError(e),'error');}
},e=>say(formatError(e),'error'));

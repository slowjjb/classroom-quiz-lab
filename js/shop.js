// Purplekit avatar shop, all user interaction stays on GitHub Pages.
// The bank server alone decides purchase prices and appends transactions.
import {auth,db,isConfigured,formatError} from './firebase.js';
import {AVATARS,createAvatarImage} from './avatars.js';
import {getIdTokenResult,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-auth.js';
import {ref,onValue,push,set,serverTimestamp} from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-database.js';

const $=id=>document.getElementById(id);
const state={uid:'',enabled:false,catalog:{},owned:{},equipped:{},balance:null,orders:{},tab:'store',subs:[]};
const say=(text,kind='')=>{$('shop-status').textContent=text;$('shop-status').dataset.kind=kind;};
const fmt=n=>Number.isFinite(Number(n))?Number(n).toLocaleString('ko-KR')+'원':'—';
const itemList=()=>AVATARS.map(a=>state.catalog[a.id]?{...a,...state.catalog[a.id]}:{...a,price:null});
function setShopReady(ready){
 $('shop-locked').hidden=ready;
 $('shop-main').hidden=!ready;
}
function stop(){
 state.subs.forEach(unsub=>unsub());state.subs=[];
 state.uid='';state.catalog={};state.owned={};state.balance=null;
 state.orders={};state.equipped={};state.enabled=false;
}
function changeTab(tab){
 state.tab=tab==='owned'?'owned':'store';
 $('shop-tab-store').classList.toggle('selected',state.tab==='store');
 $('shop-tab-owned').classList.toggle('selected',state.tab==='owned');
 render();
}
$('shop-tab-store').addEventListener('click',()=>changeTab('store'));
$('shop-tab-owned').addEventListener('click',()=>changeTab('owned'));
function card(item){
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
   action.textContent=pending?'결제 처리 중…':state.enabled?'구매하기':'상점 준비 중';
   action.disabled=!state.enabled||pending||item.price===null;
   action.addEventListener('click',()=>void buy(id,item,action));
 }
 box.append(image,name,data,action);return box;
}
function render(){
 $('shop-owned-count').textContent='('+itemList().filter(i=>state.owned[i.id]===true||i.id==='a01').length+')';
 $('shop-balance').textContent=state.balance===null?'—':fmt(state.balance.balance);
 $('shop-wallet-time').textContent=state.balance?.updatedAt?
   '최근 동기화 '+new Date(state.balance.updatedAt).toLocaleTimeString('ko-KR'):'은행 잔액 동기화 대기';
 $('shop-help').textContent=state.enabled
   ? '구매 요청은 보통 1분 이내 처리됩니다. 실제 금액은 학급은행 거래내역에 기록됩니다.'
   : '상점 구매는 현재 비활성화되어 있습니다. 내 보관함의 캐릭터 장착은 무료로 이용할 수 있습니다.';
 const items=itemList().filter(i=>state.tab!=='owned'||state.owned[i.id]===true||i.id==='a01');
 const grid=$('shop-catalog');grid.replaceChildren();
 if(!items.length){const p=document.createElement('p');p.textContent='보유한 캐릭터가 없습니다.';grid.append(p);}
 else for(const item of items)grid.append(card(item));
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
 if(!confirm(item.name+'을(를) '+fmt(item.price)+'에 구매하시겠습니까?\n학급은행 잔액에서 차감됩니다.'))return;
 button.disabled=true;
 try{
   const newRef=push(ref(db,'v9/shop/requests/'+state.uid));
   await set(newRef,{itemId:id,createdAt:serverTimestamp()});
   say('구매 요청을 접수했습니다. 은행 원장 처리 후 보관함에 자동 반영됩니다.','success');
 }catch(e){say('구매 요청 실패: '+formatError(e),'error');}
 finally{render();}
}
async function equip(id,button){
 if(!state.uid||!state.owned[id]&&! (id==='a01'))return;
 button.disabled=true;
 try{
   await set(ref(db,'v9/shop/equipped/'+state.uid),{avatarId:id});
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

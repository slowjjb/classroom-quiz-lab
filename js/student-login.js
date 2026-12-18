// Student sign-in via the existing live class-bank Sheet; no student Google approval.
import {auth,db,isConfigured,formatError} from './firebase.js';
import {bankAuthUrl} from './bank-auth-config.js';
import {saveBankStudentName} from './bank-name-prefill.js';
import {signInWithCustomToken,signInAnonymously,signOut,onAuthStateChanged,getIdTokenResult,browserLocalPersistence,setPersistence} from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-auth.js';
import {get,ref} from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-database.js';

const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search),roomCode=params.get('code')||'';
const nextPage=params.get('next')==='shop'?'shop':'';
const fromLobby=params.get('from')==='lobby';
const bankOnly=nextPage==='shop'||params.get('bank')==='1';
const destination=new URL(nextPage==='shop'?'shop.html':'join.html',location.href);
if(/^\d{6}$/.test(roomCode))destination.searchParams.set('code',roomCode);
if(fromLobby)destination.searchParams.set('from','lobby');
if(bankOnly)destination.searchParams.set('bank','1');
if(nextPage==='shop')$('student-direct-join').textContent='상점으로 돌아가기';
$('student-direct-join').href=destination.href;
const guestButton=$('student-guest-start'),bankButton=$('student-bank-start');
const stateKey='purplekit-bank-login-state';
const nextKey='purplekit-bank-login-next',codeKey='purplekit-bank-login-code';
const roomKey='quizlab-v2-active-room',identityKey='quizlab-v2-room-identity';
if(bankOnly)$('student-guest-card').hidden=true;
let ready=false,busy=false,bankReady=false,checking=0;
const status=(message,kind='')=>{
 const el=$('student-login-feedback');el.textContent=message;el.dataset.kind=kind;
};
function updateButtons(){
 guestButton.disabled=bankOnly||!ready||busy;
 bankButton.disabled=!ready||busy||!bankReady;
}
async function assertBankRules(user){
 if(!user||!/\bbank-501\d{2}\b/.test(user.uid))throw Error('학생 은행 계정이 아닙니다.');
 const result=await getIdTokenResult(user);
 if(result.signInProvider!=='custom'||result.claims.bankStudent!==true||String(result.claims.bankAccountId)!==user.uid.slice(5))
   throw Error('인증된 학생 계정이 아닙니다.');
 try{await get(ref(db,'v8/bankStudentCheck'));}
 catch{throw Error('Firebase v8 학생 보안 규칙이 적용되지 않았습니다. 선생님께 문의해 주세요.');}
}
async function handleReturn(){
 const fragment=new URLSearchParams(location.hash.replace(/^#/,''));
 const token=fragment.get('bankToken'),state=fragment.get('bankState'),bankName=fragment.get('bankName');
 if(!token)return false;
 // Strip bearer token from the address immediately, before any async work.
 history.replaceState(null,'',location.pathname+location.search);
 const expected=sessionStorage.getItem(stateKey);
 const savedNext=sessionStorage.getItem(nextKey),savedCode=sessionStorage.getItem(codeKey)||roomCode;
 sessionStorage.removeItem(stateKey);
 sessionStorage.removeItem(nextKey);sessionStorage.removeItem(codeKey);
 if(!expected||state!==expected){
   status('로그인 요청 확인에 실패했습니다. 퍼플킷 로그인 버튼부터 다시 시작해 주세요.','error');
   return true;
 }
 if(!isConfigured){status('Firebase가 설정되지 않았습니다.','error');return true;}
 busy=true;updateButtons();status('은행 계정으로 Firebase에 로그인 중입니다…');
 try{
   await auth.authStateReady();
   await setPersistence(auth,browserLocalPersistence);
   const previous=auth.currentUser?.uid;
   const credential=await signInWithCustomToken(auth,token);
   await assertBankRules(credential.user);
   if(bankName)saveBankStudentName(sessionStorage,credential.user.uid,bankName);
   for(const key of [roomKey,identityKey]){
     let saved=null;try{saved=JSON.parse(sessionStorage.getItem(key)||'null');}catch(_){}
     if(saved&&((saved.uid&&saved.uid!==credential.user.uid)||(!saved.uid&&previous!==credential.user.uid)))sessionStorage.removeItem(key);
   }
   status('학급은행 학생 계정으로 로그인했습니다. 게임으로 이동합니다.','success');
   const afterBank=new URL(savedNext?.startsWith('shop')?'shop.html':'join.html',location.href);
   if(/^\d{6}$/.test(savedCode))afterBank.searchParams.set('code',savedCode);
   if(savedNext==='shop-lobby')afterBank.searchParams.set('from','lobby');
   afterBank.searchParams.set('bank','1');
   location.replace(afterBank.href);
 }catch(error){
   status(formatError(error),'error');
 }finally{busy=false;updateButtons();}
 return true;
}
async function guestStart(){
 if(bankOnly||!ready||busy)return;
 busy=true;updateButtons();status('비회원으로 게임에 참여합니다…');
 try{
   await auth.authStateReady();
   await setPersistence(auth,browserLocalPersistence);
   if(auth.currentUser&&!auth.currentUser.isAnonymous){
     await signOut(auth);
     sessionStorage.removeItem(roomKey);
   }
   if(!auth.currentUser)await signInAnonymously(auth);
   // Guests cannot shop; a guest login always leads to the normal game entry.
   sessionStorage.removeItem(roomKey);sessionStorage.removeItem(identityKey);
   location.assign(destination.href);
 }catch(error){status(formatError(error),'error');}
 finally{busy=false;updateButtons();}
}
function bankStart(){
 if(!ready||busy||!bankReady)return;
 const state=Array.from(crypto.getRandomValues(new Uint8Array(24)),x=>x.toString(16).padStart(2,'0')).join('');
 sessionStorage.setItem(stateKey,state);
 sessionStorage.setItem(codeKey,roomCode);
 if(nextPage==='shop')sessionStorage.setItem(nextKey,fromLobby?'shop-lobby':'shop');
 else sessionStorage.removeItem(nextKey);
 const url=new URL(bankAuthUrl);
 url.searchParams.set('state',state);
 if(/^\d{6}$/.test(roomCode))url.searchParams.set('code',roomCode);
 location.assign(url.href);
}
guestButton.addEventListener('click',()=>void guestStart());
bankButton.addEventListener('click',bankStart);
if(!isConfigured)status('Firebase 연결 설정이 필요합니다.','error');
else{
 const returning=!!new URLSearchParams(location.hash.replace(/^#/,'')).get('bankToken');
 if(returning){
   // Running before state listeners prevents a second login attempt from taking over.
   void handleReturn();
 }else{
   onAuthStateChanged(auth,async user=>{
     const epoch=++checking;ready=true;bankReady=false;updateButtons();
     if(!user){
       bankReady=!!bankAuthUrl;updateButtons();
       status(bankOnly?'학급은행 계정으로 다시 로그인해 주세요.':'비회원 또는 학급은행 계정을 선택해 주세요.');
       return;
     }
     if(!bankAuthUrl){
       status('비회원 게임은 이용 가능합니다. 학급은행 로그인은 선생님이 연결 주소를 설정한 뒤 이용할 수 있습니다.');
       return;
     }
     // The published v8/bankLoginReady gate is intentionally readable by anonymous users only.
     // Existing Google/bank users should still be able to switch to bank sign-in.
     if(user.isAnonymous){
       try{await get(ref(db,'v8/bankLoginReady'));}
       catch{
         if(epoch===checking)status('비회원 게임은 이용 가능합니다. 학급은행 로그인은 Firebase v8 규칙을 게시한 뒤 이용할 수 있습니다.');
         return;
       }
     }
     if(epoch!==checking)return;
     bankReady=true;updateButtons();
     const tokenResult=await getIdTokenResult(user).catch(()=>null);
     if(epoch!==checking)return;
     status(tokenResult?.signInProvider==='custom'&&tokenResult.claims.bankStudent===true
       ?'학급은행 계정으로 로그인되어 있습니다. 다른 학생 계정으로 전환할 수 있습니다.'
       :'시작 방법을 선택해 주세요.');
   },error=>{ready=false;updateButtons();status(formatError(error),'error');});
 }
}

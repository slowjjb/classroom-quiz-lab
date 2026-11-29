// Student login selection. The live database is the only backend.
import {auth,db,isConfigured,formatError} from './firebase.js';
import {GoogleAuthProvider,linkWithPopup,signInWithPopup,signInAnonymously,signOut,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-auth.js';
import {get,ref} from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-database.js';

const $=id=>document.getElementById(id);
const query=new URLSearchParams(location.search),code=query.get('code')||'';
const destination=new URL('join.html',location.href);
if(/^\d{6}$/.test(code))destination.searchParams.set('code',code);
$('student-direct-join').href=destination.href;
let busy=false,ready=false,googleReady=false,existingAccount=false,verification=0;
const guestButton=$('student-guest-start'),googleButton=$('student-google-start');
const status=(message,kind='')=>{const el=$('student-login-feedback');el.textContent=message;el.dataset.kind=kind;};
function refreshButtons(){
 guestButton.disabled=!ready||busy;
 googleButton.disabled=!ready||busy||!googleReady;
}
async function checkGoogleRules(){
 try{
  // v7 is deployed separately from GitHub; if missing, NEVER upgrade an anonymous UID.
  await get(ref(db,'v7/guestUpgradeCheck'));
  return true;
 }catch{return false;}
}
async function assertStudentAccount(user){
 if(!user?.providerData?.some(p=>p.providerId==='google.com'))throw Error('Google 계정을 확인할 수 없습니다.');
 try{
  await get(ref(db,'v7/googleStudentCheck'));
 }catch{
  throw Error('학생 Google 계정을 사용할 수 없습니다. 선생님이 Firebase 통합 규칙을 게시했는지 확인해 주세요. 교사 전용 계정이면 학생 계정으로 로그인해 주세요.');
 }
}
async function guestStart(){
 if(!ready||busy)return;
 busy=true;refreshButtons();status('비회원으로 입장하고 있습니다…');
 try{
  const old=auth.currentUser;
  if(old&&!old.isAnonymous){await signOut(auth);sessionStorage.removeItem('quizlab-v2-active-room');}
  if(!auth.currentUser)await signInAnonymously(auth);
  location.assign(destination.href);
 }catch(error){status(formatError(error),'error');}
 finally{busy=false;refreshButtons();}
}
async function googleStart(){
 if(!ready||busy||!googleReady)return;
 busy=true;refreshButtons();
 const before=auth.currentUser,oldUid=before?.uid||'';
 const provider=new GoogleAuthProvider();
 provider.setCustomParameters({prompt:'select_account'});
 status(existingAccount?'기존 Google 계정으로 로그인하고 있습니다…':'Google 계정 연결을 시작합니다…');
 try{
  let user=before;
  if(before?.providerData?.some(p=>p.providerId==='google.com')){
   user=before;
  }else if(before?.isAnonymous&&!existingAccount){
   try{user=(await linkWithPopup(before,provider)).user;}
   catch(error){
    if(['auth/credential-already-in-use','auth/email-already-in-use'].includes(error?.code)){
     existingAccount=true;
     googleButton.textContent='기존 Google 계정으로 로그인';
     status('선택한 Google 계정은 이미 등록되어 있습니다. 기존 비회원 기록은 이 계정에 자동 합쳐지지 않습니다. 계속하려면 버튼을 다시 눌러 주세요.','error');
     return;
    }
    throw error;
   }
  }else{
   user=(await signInWithPopup(auth,provider)).user;
  }
  await user.getIdToken(true);
  await assertStudentAccount(user);
  if(oldUid&&user.uid!==oldUid)sessionStorage.removeItem('quizlab-v2-active-room');
  status('Google 로그인이 확인되었습니다. 게임 입장 화면으로 이동합니다.','success');
  location.assign(destination.href);
 }catch(error){status(formatError(error),'error');}
 finally{busy=false;refreshButtons();}
}
guestButton.addEventListener('click',()=>void guestStart());
googleButton.addEventListener('click',()=>void googleStart());
if(!isConfigured){
 status('Firebase 연결 설정이 필요합니다. 선생님께 알려 주세요.','error');
}else{
 onAuthStateChanged(auth,async user=>{
  const token=++verification;ready=true;refreshButtons();
  if(!user){
   googleReady=false;refreshButtons();
   status('비회원 또는 Google 계정을 선택해 주세요.');
   if(!busy)void signInAnonymously(auth).catch(error=>status(formatError(error),'error'));
   return;
  }
  googleReady=false;refreshButtons();
  const valid=await checkGoogleRules();
  if(token!==verification)return;
  googleReady=valid;refreshButtons();
  if(!valid){
   status('비회원 게임은 정상적으로 이용할 수 있습니다. Google 로그인은 선생님이 최신 Firebase 규칙을 적용한 뒤 사용할 수 있습니다.');
  }else if(user.providerData?.some(p=>p.providerId==='google.com')){
   status('Google 계정이 연결되어 있습니다. Google 계정으로 시작할 수 있습니다.','success');
  }else{
   status('시작 방법을 선택해 주세요.');
  }
 },error=>{ready=false;refreshButtons();status(formatError(error),'error');});
}

import { startQuizView, stopQuizView, setAvatarRoster } from './classic-student.js?v=3.14-fit2-catalog-a08acc70';
import { startGoldView, stopGoldView } from './gold-student.js?v=6.0.0-alpha.43-fit2-catalog-a08acc70';
import { startFishingView, stopFishingView } from './fishing-student.js?v=6.0.0-alpha.43';
import { startRacingGarageView, stopRacingGarageView, releaseRacingCarOnExplicitLeave } from './racing-student-garage.js?v=6.0.0-alpha.43-catalog-a08acc70';
import { startRacingGame, stopRacingGame } from './racing-student-game.js?v=6.0.0-alpha.43-catalog-a08acc70';
import { AVATARS, avatarInfo, normalizeAvatarId, createAvatarImage } from './avatars.js?v=avatars38-fit2-catalog-a08acc70';
import {BACKGROUND_PRESETS,backgroundPreset,applyCardBackground,validBackgroundId} from './shop-catalog-presets.js?v=bg21-catalog-a08acc70';
import { auth, db, isConfigured, formatError } from './firebase.js';
import { normalizeStudentName as normalizeName } from './names.js';
import {getBankStudentName} from './bank-name-prefill.js';
import {APP_VERSION,APP_BUILD,checkPublishedVersion,checkRoomVersion,showOutdatedNotice,openFreshPage} from './version-guard.js?v=6.0.0-alpha.43';
import { browserLocalPersistence, setPersistence, signInAnonymously, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-auth.js';
import { ref, get, set, remove, onValue, onDisconnect, push, serverTimestamp, runTransaction, update } from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-database.js';

const $ = id => document.getElementById(id);
const NAME_KEY='quizlab-v2-display-name', SESSION_KEY='quizlab-v2-active-room';
const params=new URLSearchParams(location.search);
const IDENTITY_KEY='quizlab-v2-room-identity';
const readSession=key=>{try{return JSON.parse(sessionStorage.getItem(key)||'null');}catch{return null;}};
const isBankUid=uid=>/^bank-501\d{2}$/.test(uid||'');
let activeCode='', activeUser=null, sessionRef=null, unsubRoom=null, unsubConnection=null, joining=false, active=false, ended=false;
let currentAvatarId='a01', currentBackgroundId='b00', pickerCategory='avatar', avatarSaving=false, leaving=false, bankShopActive=false;
let bankOwned=null, unsubAvatarOwnership=null, avatarContext=0;
const savedName=localStorage.getItem(NAME_KEY); if(savedName)$('join-name').value=savedName;
const fromUrl=params.get('code')||'';
if(/^\d{6}$/.test(fromUrl))$('join-code').value=fromUrl;
const loginChoiceUrl=new URL('../login.html',import.meta.url);
if(/^\d{6}$/.test(fromUrl))loginChoiceUrl.searchParams.set('code',fromUrl);
$('join-login-change').href=loginChoiceUrl.href;
function feedback(value,kind=''){$('join-feedback').textContent=value;$('join-feedback').dataset.kind=kind;}
function hideVersionNotice(){$('join-version-warning').hidden=true;}
function demandUpdate(report){
  showOutdatedNotice($('join-version-warning'),report);
  feedback('현재 열려 있는 퍼플킷이 최신 버전보다 오래됐습니다. 아래 버튼으로 새로고침한 다음 입장해 주세요.','error');
}
$('join-version-reload').addEventListener('click',()=>openFreshPage());
function onlineStatus(value,ok=false){$('join-connection').textContent=value;$('join-dot').classList.toggle('connected',ok);}
function roomStatus(value){$('student-room-state').textContent=({lobby:'입장 가능',locked:'입장 마감',ended:'방 종료'})[value]||'상태 확인 중';}

function setActive(flag){active=flag;$('join-room-btn').hidden=flag;$('leave-room-btn').hidden=!flag;$('join-code').disabled=flag;$('join-name').disabled=flag;$('student-room').hidden=!flag;$('avatar-self').hidden=!flag;}
function syncAvatarShopEntry(){
  const shopUrl=new URL('../shop.html',import.meta.url);
  const code=activeCode||$('join-code').value.trim();
  if(/^\d{6}$/.test(code)){shopUrl.searchParams.set('code',code);shopUrl.searchParams.set('from','lobby');}
  $('avatar-shop-link').href=shopUrl.href;
  $('avatar-choose').hidden=false;
  $('avatar-choose').textContent=bankShopActive?'캐릭터·배경 고르기':'캐릭터 고르기';
  $('avatar-current-background').hidden=!bankShopActive;
  $('avatar-shop-link').hidden=!bankShopActive;
}
function availableAvatars(){
  return bankShopActive?AVATARS.filter(item=>bankOwned?.[item.id]===true):AVATARS.filter(item=>item.starter!==false);
}
function availableBackgrounds(){
  return bankShopActive?BACKGROUND_PRESETS.filter(item=>item.id==='b00'||bankOwned?.[item.id]===true):[];
}
function stopAvatarOwnership(){
  avatarContext++;avatarSaving=false;bankOwned=null;
  if(unsubAvatarOwnership){unsubAvatarOwnership();unsubAvatarOwnership=null;}
}
function watchAvatarOwnership(user){
  if(!bankShopActive)return;
  const context=avatarContext;
  const stillHere=()=>active&&!ended&&context===avatarContext&&activeUser?.uid===user.uid&&auth.currentUser?.uid===user.uid;
  unsubAvatarOwnership=onValue(ref(db,'v9/shop/owned/'+user.uid),snap=>{
    if(!stillHere())return;
    bankOwned=snap.val()||{};
    if($('avatar-dialog').open)buildStylePicker();
  },()=>{
    if(!stillHere())return;
    bankOwned=null;
    if($('avatar-dialog').open){
      buildStylePicker();
      $('avatar-feedback').textContent='보유 아이템을 확인하지 못했습니다. 연결 상태를 확인해 주세요.';
    }
  });
}
async function stopPresence() {
  if(unsubConnection){unsubConnection();unsubConnection=null;}
  const old=sessionRef;sessionRef=null;
  if(old){
    try{await onDisconnect(old).cancel();}catch(_){/* 연결 종료 명령이 이미 해제됐을 수 있습니다. */}
    try{await remove(old);}catch(_){/* 교사가 회원을 제거한 뒤에는 삭제 권한이 없을 수 있습니다. */}
  }
}
async function leaveRoom(showMessage=true,preserveSession=false){
  if(showMessage)await releaseRacingCarOnExplicitLeave();
  if(!preserveSession)sessionStorage.removeItem(SESSION_KEY);
  stopQuizView();stopGoldView();stopFishingView();stopRacingGarageView();stopRacingGame();
  if($('avatar-dialog').open)$('avatar-dialog').close();
  setAvatarRoster({});
  if(unsubRoom){unsubRoom();unsubRoom=null;}
  stopAvatarOwnership();setActive(false);ended=false;bankShopActive=false;syncAvatarShopEntry();
  await stopPresence();activeCode='';activeUser=null;
  onlineStatus('방에서 나왔습니다.');
  if(showMessage)feedback('대기실에서 나왔습니다. 이름은 재접속을 위해 보존됩니다.');
}
function renderRoom(data){
  if(!active)return;
  const meta=data?.meta;
  if(!meta){feedback('방이 삭제되거나 존재하지 않습니다. 다시 참여해 주세요.','error');leaveRoom(false);return;}
  $('student-room-title').textContent=meta.title||'퀴즈 대기실';roomStatus(meta.state);
  $('student-room-meta').textContent=`참여 코드 ${activeCode} · ${meta.setTitle||'문제 미선택'} · ${meta.mode==='racing'?'대기실에서 자동차를 선택하고, 경주가 시작되면 문제를 풀어 달려요!':'게임을 시작하면 아래에 문제가 나타납니다.'}`;
  $('avatar-self').hidden=meta.state==='ended'||(meta.mode==='racing'&&meta.state!=='lobby');
  $('join-generic-wait').hidden=meta.mode==='racing';
  if(meta.state==='ended'&&!ended){
    ended=true;stopAvatarOwnership();if($('avatar-dialog').open)$('avatar-dialog').close();feedback('선생님이 방을 종료했습니다. 대기실 나가기를 눌러 주세요.');stopQuizView();stopGoldView();stopFishingView();stopRacingGarageView();stopRacingGame();stopPresence();onlineStatus('방이 종료되었습니다.');
  }
  const roster=data.members||{};
  if(activeUser&&!roster[activeUser.uid]?.profile){
    // The server may deliver a stale roster during a transient resubscribe.
    // A confirmed removal must terminate all game subscriptions once.
    if(!leaving){
      leaving=true;
      void leaveRoom(false).then(()=>{
        feedback('선생님이 대기실에서 내보냈습니다. 이름을 확인하고 다시 참여할 수 있습니다.','error');
      }).finally(()=>{leaving=false;});
    }
    return;
  }
  const avatars=Object.fromEntries(Object.entries(roster).map(([memberUid,m])=>[memberUid,normalizeAvatarId(m?.profile?.avatarId)]));
  setAvatarRoster(avatars);
  const own=roster[activeUser?.uid]?.profile;
  if(own){currentAvatarId=normalizeAvatarId(own.avatarId);currentBackgroundId=backgroundPreset(own.backgroundId).id;renderOwnAvatar();}
  const members=Object.entries(roster)
    .filter(([,m])=>Object.keys(m?.connections||{}).length>0)
    .map(([memberUid,m])=>({uid:memberUid,name:m.profile?.name||'이름 없음',avatarId:normalizeAvatarId(m.profile?.avatarId),backgroundId:m.profile?.backgroundId||'b00'}));
  $('join-count').textContent=`${members.length}명`;
  const list=$('join-members');list.replaceChildren();
  if(!members.length){const p=document.createElement('div');p.className='empty-state';p.textContent='접속 중인 친구가 없습니다.';list.append(p);return;}
  members.forEach(member=>{
    const el=document.createElement('div');el.className='student-item avatar-member';
    applyCardBackground(el,member.backgroundId);
    const icon=createAvatarImage(member.avatarId,{size:'sm'});
    const t=document.createElement('span');t.textContent=member.name;
    el.append(icon,t);list.append(el);
  });
}
function renderOwnAvatar(){
  const selected=avatarInfo(currentAvatarId);
  const spot=$('avatar-current');spot.replaceChildren(createAvatarImage(selected.id,{size:'md'}));
  $('avatar-current-name').textContent=selected.name;
  $('avatar-current-background').textContent='내 배경: '+backgroundPreset(currentBackgroundId).name;
  for(const button of $('avatar-grid').querySelectorAll('[data-avatar-id]')){
    const isSelected=button.dataset.avatarId===currentAvatarId;
    button.setAttribute('aria-pressed',String(isSelected));
    button.classList.toggle('chosen',isSelected);
  }
  renderBackgroundSelection();
}
function renderBackgroundSelection(){
  for(const button of $('background-grid').querySelectorAll('[data-background-choice]')){
    const isSelected=button.dataset.backgroundChoice===currentBackgroundId;
    button.setAttribute('aria-pressed',String(isSelected));
    button.classList.toggle('chosen',isSelected);
  }
}
function buildBackgroundPicker(){
  const grid=$('background-grid');grid.replaceChildren();
  $('avatar-dialog-help').textContent='기본 배경과 내가 보유한 배경을 고를 수 있어요. 새로 구매한 배경도 자동으로 나타납니다.';
  for(const item of availableBackgrounds()){
    const button=document.createElement('button');button.type='button';
    button.className='avatar-choice background-choice';button.dataset.backgroundChoice=item.id;
    button.setAttribute('aria-label',item.name+' 선택');
    const preview=document.createElement('div');preview.className='background-choice-preview';
    applyCardBackground(preview,item.id);
    const image=createAvatarImage(currentAvatarId,{size:'sm',decorative:true});
    const name=document.createElement('span');name.textContent=$('join-name').value||'내 이름';
    preview.append(image,name);
    const label=document.createElement('span');label.textContent=item.name;
    button.append(preview,label);button.addEventListener('click',()=>chooseBackground(item.id));grid.append(button);
  }
  renderBackgroundSelection();
}
function buildStylePicker(){
  if(!bankShopActive)pickerCategory='avatar';
  const background=pickerCategory==='background';
  $('avatar-style-tabs').hidden=!bankShopActive;
  $('avatar-tab').setAttribute('aria-pressed',String(!background));
  $('background-tab').setAttribute('aria-pressed',String(background));
  $('avatar-grid').hidden=background;
  $('background-grid').hidden=!background;
  $('avatar-dialog-title').textContent=background?'나의 배경을 골라요!':'나의 캐릭터를 골라요!';
  if(background)buildBackgroundPicker();else buildAvatarPicker();
}
function selectStyleCategory(category){
  if(avatarSaving||!active||ended||(!bankShopActive&&category==='background'))return;
  pickerCategory=category;
  $('avatar-feedback').textContent='';
  buildStylePicker();
}
function buildAvatarPicker(){
  const grid=$('avatar-grid');grid.replaceChildren();
  const choices=availableAvatars();
  $('avatar-dialog-help').textContent=bankShopActive?'내가 보유한 캐릭터만 고를 수 있어요. 새로 구매한 캐릭터도 자동으로 나타납니다.':'기본 무료 캐릭터를 고를 수 있어요. 친구들과 같은 캐릭터를 선택해도 괜찮아요.';
  if(!choices.length){
    const message=document.createElement('p');
    message.textContent=bankOwned===null?'보유 캐릭터를 확인하고 있습니다…':'보유한 캐릭터가 없습니다.';
    grid.append(message);
  }
  for(const avatar of choices){
    const button=document.createElement('button');button.type='button';
    button.className='avatar-choice';button.dataset.avatarId=avatar.id;
    button.setAttribute('aria-label',`${avatar.name} 선택`);
    const image=createAvatarImage(avatar.id,{size:'lg'});
    const label=document.createElement('span');label.textContent=avatar.name;
    button.append(image,label);button.addEventListener('click',()=>chooseAvatar(avatar.id));grid.append(button);
  }
  renderOwnAvatar();
}
async function chooseAvatar(id){
  if(!active||!activeCode||!activeUser||ended||avatarSaving||auth.currentUser?.uid!==activeUser.uid)return;
  if(!availableAvatars().some(avatar=>avatar.id===id))return;
  avatarSaving=true;
  const requestedCode=activeCode,requestedUid=activeUser.uid,context=avatarContext;
  const stillHere=()=>active&&!ended&&context===avatarContext&&requestedCode===activeCode&&requestedUid===activeUser?.uid&&requestedUid===auth.currentUser?.uid;
  $('avatar-feedback').textContent='캐릭터를 저장하고 있습니다…';
  try{
    if(bankShopActive){
      // Atomic leaf-only update: preserve equipped background and room membership.
      await update(ref(db),{
        [`v9/shop/equipped/${requestedUid}/avatarId`]:id,
        [`v2/rooms/${requestedCode}/members/${requestedUid}/profile/avatarId`]:id
      });
    }else await update(ref(db,`v2/rooms/${requestedCode}/members/${requestedUid}/profile`),{avatarId:id});
    if(!stillHere())return;
    currentAvatarId=id;renderOwnAvatar();
    $('avatar-feedback').textContent=`${avatarInfo(id).name} 선택 완료! 친구들 화면에도 표시됩니다.`;
    $('avatar-dialog').close();
  }catch(err){if(stillHere())$('avatar-feedback').textContent='캐릭터 저장 실패: '+formatError(err);}
  finally{if(context===avatarContext)avatarSaving=false;}
}
async function chooseBackground(id){
  if(!active||!activeCode||!activeUser||ended||avatarSaving||auth.currentUser?.uid!==activeUser.uid||!bankShopActive)return;
  if(!availableBackgrounds().some(item=>item.id===id))return;
  avatarSaving=true;
  const requestedCode=activeCode,requestedUid=activeUser.uid,context=avatarContext;
  const stillHere=()=>active&&!ended&&context===avatarContext&&requestedCode===activeCode&&requestedUid===activeUser?.uid&&requestedUid===auth.currentUser?.uid;
  $('avatar-feedback').textContent='배경을 저장하고 있습니다…';
  try{
    // Update only the two background leaves, retaining the character and session.
    await update(ref(db),{
      [`v9/shop/equipped/${requestedUid}/backgroundId`]:id,
      [`v2/rooms/${requestedCode}/members/${requestedUid}/profile/backgroundId`]:id
    });
    if(!stillHere())return;
    currentBackgroundId=id;renderOwnAvatar();
    $('avatar-feedback').textContent=backgroundPreset(id).name+' 선택 완료!';
    $('avatar-dialog').close();
  }catch(err){if(stillHere())$('avatar-feedback').textContent='배경 저장 실패: '+formatError(err);}
  finally{if(context===avatarContext)avatarSaving=false;}
}
$('avatar-tab').addEventListener('click',()=>selectStyleCategory('avatar'));
$('background-tab').addEventListener('click',()=>selectStyleCategory('background'));
$('avatar-choose').addEventListener('click',()=>{
  if(!active||ended)return;
  $('avatar-feedback').textContent='';pickerCategory='avatar';buildStylePicker();
  if(!$('avatar-dialog').open)$('avatar-dialog').showModal();
});
$('avatar-close').addEventListener('click',()=>$('avatar-dialog').close());
$('avatar-dialog').addEventListener('click',event=>{if(event.target===$('avatar-dialog'))$('avatar-dialog').close();});
buildStylePicker();
function watchConnection(uid,name){
  if(unsubConnection)unsubConnection();
  unsubConnection=onValue(ref(db,'.info/connected'),async snap=>{
    if(!active||activeUser?.uid!==uid||ended)return;
    if(snap.val()!==true){sessionRef=null;onlineStatus('인터넷 연결이 끊어졌습니다.');feedback('연결 복구 후 자동으로 대기실에 다시 참여합니다.');return;}
    const path=push(ref(db,`v2/rooms/${activeCode}/members/${uid}/connections`));
    try{
      await onDisconnect(path).remove(); // 연결이 끊기면 서버가 세션을 제거합니다.
      await set(path,{at:serverTimestamp(),clientBuild:APP_BUILD});
      if(!active||activeUser?.uid!==uid||ended){await remove(path);return;}
      sessionRef=path;onlineStatus('실시간 연결 성공',true);
      feedback(`'${name}'님, 대기실에 입장했습니다!`,'success');
    }catch(err){try{await onDisconnect(path).cancel();}catch(_){}
      onlineStatus('입장 연결 실패');feedback(`접속 기록 저장 실패: ${formatError(err)}`,'error');}
  },err=>feedback(formatError(err),'error'));
}
async function reserveName(code,name,uid){
  // runTransaction은 서버에서 충돌을 해결합니다. 동시에 같은 이름을 신청해도 한 UID만 성공합니다.
  const claimRef=ref(db,`v2/rooms/${code}/nameClaims/${name}`);
  const result=await runTransaction(claimRef,current=>{
    if(current===null||current===uid)return uid;
    return undefined;
  },{applyLocally:false});
  if(!result.committed)throw new Error(`'${name}'은(는) 이미 다른 학생이 사용 중입니다. 다른 이름을 입력해 주세요.`);
  return claimRef;
}
async function releaseOrphanClaim(claimRef,profileRef){
  // 이름 선점은 성공했지만 프로필 저장은 실패한 경우에만 고아 선점을 정리합니다.
  try{if(!(await get(profileRef)).exists())await remove(claimRef);}catch(_){/* 후속 재접속 시 복구 또는 교사가 정리 가능 */}
}
async function joinRoom(automatic=false){
  if(!isConfigured||joining||active||leaving)return;
  joining=true;$('join-room-btn').disabled=true;
  const code=$('join-code').value.trim(),inputName=$('join-name').value.trim();
  try{
    if(!/^\d{6}$/.test(code))throw new Error('참여 코드를 숫자 6자리로 입력해 주세요.');
    hideVersionNotice();
    feedback('최신 퍼플킷 버전을 확인하고 있습니다…');
    const latest=await checkPublishedVersion();
    const siteReport=checkRoomVersion(null,latest);
    if(!siteReport.ok){demandUpdate(siteReport);return;}
    const requestedName=normalizeName(inputName);
    feedback('방과 이름 중복을 확인하고 있습니다…');
    await auth.authStateReady();
    const recovery=readSession(SESSION_KEY),identity=readSession(IDENTITY_KEY);
    const cachedBank=readSession('quizlab-v2-bank-name-prefill');
    if(recovery?.code===code&&!recovery.uid&&isBankUid(cachedBank?.uid)&&auth.currentUser?.uid!==cachedBank.uid){guideBankRecovery(code);return;}
    const expected=[recovery,identity].find(info=>info?.code===code&&isBankUid(info.uid)&&info.name===requestedName);
    if((expected&&auth.currentUser?.uid!==expected.uid)||(params.get('bank')==='1'&&!isBankUid(auth.currentUser?.uid))){
      guideBankRecovery(code);return;
    }
    if(!auth.currentUser)await setPersistence(auth,browserLocalPersistence);
    if(auth.currentUser&&!auth.currentUser.isAnonymous){
      const claims=await auth.currentUser.getIdTokenResult();
      const isBank=claims.signInProvider==='custom'&&claims.claims.bankStudent===true
        && auth.currentUser.uid==='bank-'+claims.claims.bankAccountId;
      if(isBank){
        try{await get(ref(db,'v8/bankStudentCheck'));}
        catch{throw new Error('학급은행 학생 로그인을 이용하려면 선생님이 v8 Firebase 통합 규칙을 게시해야 합니다.');}
      }else if(auth.currentUser.providerData?.some(p=>p.providerId==='google.com')){
        try{await get(ref(db,'v7/googleStudentCheck'));}
        catch{throw new Error('학생 Google 계정은 이 방에서 허용되지 않습니다. 로그인 방식을 다시 선택해 주세요.');}
      }else throw new Error('지원되지 않는 로그인 방식입니다. 로그인 방법을 다시 선택해 주세요.');
    }
    const user=auth.currentUser||(await signInAnonymously(auth)).user;
    // The shop is opt-in: until its rules and backend are activated, retain the
    // existing avatar picker and all prior gameplay behavior.
    stopAvatarOwnership();bankShopActive=false;let bankEquippedAvatar='',bankEquippedBackground='b00';
    if(/^bank-501\d{2}$/.test(user.uid)){
      try{
        const on=await get(ref(db,'v9/shop/enabled'));
        if(typeof on.val()==='boolean'){
          bankShopActive=on.val()===true;
          const [equipped,owned]=await Promise.all([
            get(ref(db,'v9/shop/equipped/'+user.uid)),
            get(ref(db,'v9/shop/owned/'+user.uid))
          ]);
          const candidate=String(equipped.val()?.avatarId||'a01');
          if(owned.val()?.[candidate]===true){
            bankShopActive=true;bankOwned=owned.val()||{};bankEquippedAvatar=candidate;
            const chosenBackground=String(equipped.val()?.backgroundId||'b00');
            if(validBackgroundId(chosenBackground)&&(chosenBackground==='b00'||owned.val()?.[chosenBackground]===true))
              bankEquippedBackground=chosenBackground;
            else throw new Error('보유하지 않은 배경이 장착돼 있습니다. 상점에서 배경을 다시 선택해 주세요.');
          }else if(bankShopActive)throw new Error('보관함 장착 데이터를 확인할 수 없습니다. 상점에서 캐릭터를 선택해 주세요.');
        }
      }catch(error){
        // A published shop that cannot verify owned equipment must not silently
        // turn purchases into free avatar access.
        if(bankShopActive)throw error;
      }
    }
    syncAvatarShopEntry();
    const metaSnap=await get(ref(db,`v2/rooms/${code}/meta`));
    if(!metaSnap.exists())throw new Error('해당 참여 코드의 게임 방이 없습니다.');
    const meta=metaSnap.val();
    if(meta.state==='ended')throw new Error('이미 종료된 게임 방입니다.');
    const roomReport=checkRoomVersion(meta,latest);
    if(!roomReport.ok){demandUpdate(roomReport);return;}
    const profileRef=ref(db,`v2/rooms/${code}/members/${user.uid}/profile`);
    const profileSnap=await get(profileRef);
    if(meta.state!=='lobby'&&!profileSnap.exists())throw new Error('입장이 마감된 방입니다.');
    // 이미 가입한 익명 UID는 예전 이름으로만 복귀합니다. 닉네임 변경으로 선점을 우회할 수 없습니다.
    const displayName=profileSnap.exists()?normalizeName(profileSnap.val().name):requestedName;
    if(auth.currentUser?.uid!==user.uid)throw new Error('로그인 상태가 변경되었습니다. 같은 계정으로 다시 입장해 주세요.');
    let claimRef=null;
    try{
      claimRef=await reserveName(code,displayName,user.uid);
      if(!profileSnap.exists()){
        if(meta.state!=='lobby')throw new Error('입장이 마감된 방입니다.');
        await set(profileRef,{name:displayName,joinedAt:Date.now(),clientBuild:APP_BUILD,...(bankShopActive?{avatarId:bankEquippedAvatar,backgroundId:bankEquippedBackground}:{})});
      }else{
        const changes={};
        if(Number(profileSnap.val()?.clientBuild)!==APP_BUILD)changes.clientBuild=APP_BUILD;
        if(bankShopActive&&profileSnap.val()?.avatarId!==bankEquippedAvatar)changes.avatarId=bankEquippedAvatar;
        if(bankShopActive&&profileSnap.val()?.backgroundId!==bankEquippedBackground)changes.backgroundId=bankEquippedBackground;
        if(Object.keys(changes).length)await update(profileRef,changes);
      }
    }catch(error){
      if(claimRef)await releaseOrphanClaim(claimRef,profileRef);
      throw error;
    }
    localStorage.setItem(NAME_KEY,displayName);$('join-name').value=displayName;
    if(auth.currentUser?.uid!==user.uid)throw new Error('로그인 상태가 변경되었습니다. 같은 계정으로 다시 입장해 주세요.');
    const roomSession=JSON.stringify({code,name:displayName,uid:user.uid});
    sessionStorage.setItem(SESSION_KEY,roomSession);
    sessionStorage.setItem(IDENTITY_KEY,roomSession);
    activeCode=code;activeUser=user;setActive(true);ended=false;
    currentAvatarId=normalizeAvatarId(bankShopActive?bankEquippedAvatar:profileSnap.val()?.avatarId);
    currentBackgroundId=backgroundPreset(bankShopActive?bankEquippedBackground:profileSnap.val()?.backgroundId).id;renderOwnAvatar();
    watchAvatarOwnership(user);
    if(meta.mode==='gold')startGoldView(code,user.uid);
    else if(meta.mode==='fishing')startFishingView(code,user.uid);
    else if(meta.mode==='racing'){startRacingGarageView(code,user.uid);startRacingGame(code,user.uid);}
    else startQuizView(code,user.uid);
    onlineStatus('실시간 서버 연결 중…');
    unsubRoom=onValue(ref(db,`v2/rooms/${code}`),snapshot=>renderRoom(snapshot.val()),err=>{
      if(active&&auth.currentUser?.uid!==activeUser?.uid){void suspendRoom();return;}
      if(active&&(/permission.denied/i.test(String(err?.code||''))||/PERMISSION_DENIED/i.test(String(err?.message||'')))){
        if(!leaving){leaving=true;void leaveRoom(false).then(()=>feedback('교사가 참가 기록을 정리했거나 방에 대한 접근 권한이 해제됐습니다. 다시 입장해 주세요.','error')).finally(()=>{leaving=false;});}
        return;
      }
      feedback(`대기실 조회 실패: ${formatError(err)}`,'error');
    });
    watchConnection(user.uid,displayName);
    if(!automatic) history.replaceState(null,'',`join.html?code=${code}${isBankUid(user.uid)?'&bank=1':''}`);
  }catch(err){feedback(formatError(err)+(String(err?.code||'').includes('permission-denied')?' v4.12 규칙이 적용되어 있는지 선생님께 확인해 주세요.':''),'error');onlineStatus('입장 실패');
    stopAvatarOwnership();bankShopActive=false;syncAvatarShopEntry();if(!automatic)sessionStorage.removeItem(SESSION_KEY);if(unsubRoom){unsubRoom();unsubRoom=null;}setActive(false);stopQuizView();stopGoldView();stopFishingView();stopRacingGarageView();stopRacingGame();activeCode='';activeUser=null;
  }finally{joining=false;$('join-room-btn').disabled=false;}
}
function guideBankRecovery(code){
  const url=new URL('../login.html',import.meta.url);
  if(/^\d{6}$/.test(code))url.searchParams.set('code',code);
  url.searchParams.set('bank','1');
  $('join-login-change').href=url.href;
  $('join-login-change').textContent='학급은행 계정으로 다시 로그인';
  onlineStatus('학급은행 로그인 필요');
  feedback('기존 참가 기록은 보존되어 있습니다. 같은 학급은행 계정으로 다시 로그인하면 재입장할 수 있습니다.','error');
}
async function suspendRoom(){
  if(!active||leaving)return;
  const wasBank=isBankUid(activeUser?.uid),code=activeCode;
  leaving=true;
  try{await leaveRoom(false,true);}
  finally{leaving=false;}
  if(wasBank){
    const info=readSession(SESSION_KEY);
    if(info?.uid===auth.currentUser?.uid&&info?.code&&info?.name){$('join-code').value=info.code;$('join-name').value=info.name;void joinRoom(true);}
    else guideBankRecovery(code);
  }else feedback('로그인 상태가 변경되었습니다. 기존 로그인 방식으로 다시 참여해 주세요.','error');
}
$('join-room-btn').addEventListener('click',()=>joinRoom(false));
$('leave-room-btn').addEventListener('click',()=>leaveRoom());
$('join-code').addEventListener('input',()=>{
  const url=new URL('../login.html',import.meta.url);
  const code=$('join-code').value.trim();
  if(/^\d{6}$/.test(code))url.searchParams.set('code',code);
  $('join-login-change').href=url.href;
});
if(!isConfigured){feedback('Firebase 연결 설정이 필요합니다.','error');onlineStatus('설정 필요');$('join-room-btn').disabled=true;}
else{
  onAuthStateChanged(auth, user=>{
    $('student-auth-mode').textContent=isBankUid(user?.uid)&&!user.isAnonymous?'학급은행 계정':user?.providerData?.some(p=>p.providerId==='google.com')?'Google 계정':user?.isAnonymous?'비회원':'로그인 필요';
    if(active&&user?.uid!==activeUser?.uid){void suspendRoom();return;}
    if(!active&&!joining&&!leaving){
      const info=readSession(SESSION_KEY);
      if(info?.code&&info?.name&&(!fromUrl||info.code===fromUrl)){
        $('join-code').value=info.code;$('join-name').value=info.name;
        if(info.uid&&info.uid!==user?.uid){
          if(isBankUid(info.uid))guideBankRecovery(info.code);
          else feedback('기존 로그인 방식으로 다시 참여해 주세요.','error');
          return;
        }
        if(params.get('bank')==='1'&&!isBankUid(user?.uid)){guideBankRecovery(info.code);return;}
        joinRoom(true);
      }else{
        const verifiedName=getBankStudentName(sessionStorage,user?.uid);
        $('join-name-hint').textContent=verifiedName?'학급은행 이름이 자동 입력되었습니다. 원하는 별명으로 수정할 수 있습니다.':'이름 또는 별명을 입력해 주세요.';
        if(verifiedName){$('join-name').value=verifiedName;}
        if(params.get('bank')==='1'&&!isBankUid(user?.uid)){guideBankRecovery(fromUrl);return;}
        onlineStatus('참여 코드를 입력해 주세요.');
      }
    }
  },err=>feedback(formatError(err),'error'));
}

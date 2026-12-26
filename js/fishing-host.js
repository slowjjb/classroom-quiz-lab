// Purplekit v5.0 — teacher-authoritative Fishing Frenzy.
import {auth,db,formatError} from './firebase.js';
import {onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-auth.js';
import {ref,get,onValue,update,runTransaction,serverTimestamp} from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-database.js';
import {makeShuffleBag,continuingGoldQuestionIndex,verifyGoldAnswer,shuffleGoldChoices,displayedGoldCorrectIndex} from './gold-core.js?v=6.0.0-alpha.26';
import {optionsArray,escapeCsv} from './classic-core.js';
import {normalizeQuestionImage} from './image-utils.js';
import {freshScore,resolveCatch,fishingRanking,FISHING_PENALTY_COOLDOWN_MS,FISHING_PENALTY_DURATION_MS} from './fishing-core.js?v=6.0.0-alpha.26';
import {makeRulesV6} from './rules-v6.js?v=6.0.0-alpha.4-catalog-a08acc70';
import {buildGoldAccuracy} from './gold-analytics.js?v=6.0.0-alpha.14';
import {CREATURES} from './fishing-core.js?v=6.0.0-alpha.26';
import {renderFishingPodium} from './fishing-podium.js?v=5.0.11-fit2-catalog-a08acc70';
import {createFishingBgm,FISHING_TRACKS} from './fishing-bgm.js?v=6.0.0-alpha.26';
const $=id=>document.getElementById(id);
const teacherBgm=createFishingBgm({role:'teacher'});
let teacher=null,code='',mode='',room=null,run=null,pub=null,states={},actions={},answers={},rights=false,operation=false,working=false,offset=0;
let subs=[],authVersion=0,focusOpen=false,teacherPenaltyId='',teacherPenaltyTimer=null;
let recentCatches=[],resultsMode='first',podiumCollapsed=false,podiumSignature='';
const serverNow=()=>Date.now()+offset;
function status(msg,err=false){const el=$('fishing-host-message');el.textContent=msg;el.dataset.kind=err?'error':'success';}
function stop(){teacherBgm.setPlaying(false);focus(false);subs.forEach(fn=>fn());subs=[];room=null;run=null;pub=null;states={};actions={};answers={};rights=false;teacherPenaltyId='';recentCatches=[];podiumCollapsed=false;podiumSignature='';if(teacherPenaltyTimer)clearTimeout(teacherPenaltyTimer);}
function formatClock(sec){const n=Math.max(0,Math.ceil(sec));return `${Math.floor(n/60)}:${String(n%60).padStart(2,'0')}`;}
function phaseDescription(uid,score){
  const state=states?.[uid],phase=state?.phase;
  if(!state)return {label:'시작 대기',tone:'idle'};
  const hasAnswer=Boolean(state.nonce&&answers?.[uid]?.[state.nonce]);
  const seconds=Number(state.phaseAt)>0?Math.max(0,Math.round((serverNow()-state.phaseAt)/1000)):0;
  if(phase==='cast')return {label:'낚싯대 투척 대기',tone:'idle'};
  if(phase==='bite')return {label:'입질 대기 / HIT',tone:'idle'};
  if(phase==='question'&&hasAnswer)return {label:`답안 제출 · 채점 대기${seconds>=10?` (${seconds}초)`:''}`,tone:seconds>=15?'warn':'pending'};
  if(phase==='question')return {label:`문제 풀이 중${seconds>=60?` (${seconds}초)`:''}`,tone:seconds>=90?'warn':'normal'};
  if(phase==='result')return {label:'결과 확인 / 다음 낚시 대기',tone:'done'};
  if(phase==='waiting')return {label:'문제 완료',tone:'done'};
  return {label:'상태 확인 중',tone:'idle'};
}
function renderMonitor(target){
  const container=$(target);container.replaceChildren();
  const roster=run?.roster||Object.fromEntries(Object.entries(pub?.scores||{}).map(([id,s])=>[id,s.name||'학생']));
  const entries=Object.entries(roster).map(([uid,name])=>({uid,name,state:phaseDescription(uid,pub?.scores?.[uid]),score:pub?.scores?.[uid]||{}}));
  entries.sort((a,b)=>(a.state.tone==='warn'?0:a.state.tone==='pending'?1:2)-(b.state.tone==='warn'?0:b.state.tone==='pending'?1:2)||a.name.localeCompare(b.name,'ko'));
  for(const item of entries){
    const row=document.createElement('div');row.className='fishing-monitor-row';row.dataset.tone=item.state.tone;
    const name=document.createElement('strong');name.textContent=item.name;
    const state=document.createElement('span');state.className='fishing-monitor-phase';state.textContent=item.state.label;
    const count=document.createElement('small');count.textContent=`정답 ${Number(item.score.correct||0)} / 풀이 ${Number(item.score.answered||0)} · Lv.${Number(item.score.level||1)}`;
    row.append(name,state,count);container.append(row);
  }
  if(!entries.length)container.textContent='게임 준비 후 학생 진행 상태가 표시됩니다.';
}
// Use the public scores already subscribed by the teacher: no additional Firebase reads.
function incomingCatches(previous,current){
  if(!previous||previous.state!=='playing'||current?.state!=='playing'||
     Number(previous.startedAt||0)!==Number(current.startedAt||0))return [];
  return Object.entries(current.scores||{}).flatMap(([uid,score])=>{
    const before=previous.scores?.[uid];
    if(!score?.lastAnswerNonce||score.lastAnswerNonce===before?.lastAnswerNonce)return [];
    const result=score.lastResult;
    if(result?.type!=='fish'||result.nonce!==score.lastAnswerNonce)return [];
    const fish=CREATURES.find(x=>x.id===result.creatureId);
    if(!fish)return [];
    return [{uid,name:score.name||'학생',creature:fish,kg:Number(result.kg)||0,at:serverNow()}];
  });
}
function appendCatchFeed(){
  const feed=$('fishing-catch-feed');feed.replaceChildren();
  if(!recentCatches.length){feed.textContent='🐠 첫 물고기가 낚이기를 기다리는 중!';return;}
  for(const item of recentCatches.slice(0,6)){
    const row=document.createElement('div');
    row.textContent=`${item.creature.tier==='legend'?'🌟':'🎣'} ${item.name} · ${item.creature.name} ${item.kg.toFixed(1)} kg 획득!`;
    feed.append(row);
  }
}
function swimCatch(item){
  if(!focusOpen||pub?.state!=='playing')return;
  const water=$('fishing-pond-catches'),pond=$('fishing-focus-pond');
  if(!water||!pond)return;
  const figure=document.createElement('figure');figure.className='fishing-swimming-catch';figure.dataset.tier=item.creature.tier;
  // Visual size represents rarity; caught kilograms and scoring remain unchanged.
  const sizes={normal:120,big:155,rare:195,legend:375};
  const desiredSize=sizes[item.creature.tier]||sizes.normal;
  // Bound large sprites to the physical sea viewport, not the entire page.
  const size=Math.max(65,Math.min(desiredSize,Math.max(65,(pond.clientHeight-56)/.78),Math.max(65,pond.clientWidth*.70)));
  figure.style.setProperty('--fish-size',size+'px');
  figure.style.left=-(size+24)+'px';
  const sprite=document.createElement('img');sprite.src=`images/fishing/thumbs/${item.creature.id}.webp?v=6.0.0-alpha.11`;
  sprite.alt=item.creature.name; sprite.onerror=()=>{const fallback=document.createElement('span');fallback.className='fishing-swim-fallback';fallback.textContent=item.creature.emoji||'🐟';sprite.replaceWith(fallback)};const caption=document.createElement('figcaption');
  caption.textContent=`${item.name} · ${item.kg.toFixed(1)} kg`;
  figure.append(sprite,caption);
  // Keep the entire sprite in the pond even for rare and legendary catches.
  const displayHeight=size*.78+38;
  const maxTop=Math.max(8,pond.clientHeight-displayHeight-12);
  const minTop=Math.min(12,maxTop);
  figure.style.top=(minTop+Math.random()*Math.max(0,maxTop-minTop))+'px';
  figure.style.setProperty('--fish-distance',(pond.clientWidth+size+72)+'px');
  const speed=5.0+Math.random()*2.2+(item.creature.tier==='legend'?1.4:item.creature.tier==='rare'?0.4:0);
  figure.style.setProperty('--fish-time',speed+'s');
  water.append(figure);
  figure.addEventListener('animationend',()=>figure.remove(),{once:true});
  setTimeout(()=>figure.remove(),8000);
}
function updateCatchEvents(previous,current){
  const incoming=incomingCatches(previous,current);
  for(const item of incoming){recentCatches.unshift(item);swimCatch(item);}
  if(incoming.length){recentCatches=recentCatches.slice(0,10);if(focusOpen)appendCatchFeed();}
}
function showTeacherPenalty(evt,force=false){
  if(!evt||pub?.state!=='playing'||(!force&&evt.id===teacherPenaltyId))return;
  teacherPenaltyId=evt.id;
  if(!focusOpen)return;
  const remaining=Number(evt.durationMs||FISHING_PENALTY_DURATION_MS)-(serverNow()-Number(evt.at||0));
  if(remaining<=0)return;
  const layer=$('fishing-focus-penalty');layer.hidden=true;
  if(teacherPenaltyTimer)clearTimeout(teacherPenaltyTimer);
  $('fishing-focus-penalty-description').textContent=({school:'🐟 물고기 떼 출몰!',jelly:'🪼 해파리 떼 습격!',ink:'🐙 먹물 주의!',shrink:'🌊 갑자기 작아진 바다!'})[evt.effect]||'🐠 깜짝 방해 이벤트!';
  layer.dataset.effect=evt.effect||'school';
  void layer.offsetWidth;layer.hidden=false;
  $('fishing-focus').classList.toggle('fishing-shrunken',evt.effect==='shrink');
  teacherPenaltyTimer=setTimeout(()=>{layer.hidden=true;$('fishing-focus').classList.remove('fishing-shrunken');},remaining);
}
function resultsEntry(parent,label,rate,sub,marker,highlight=''){
  const row=document.createElement('div');row.className='fishing-results-entry';
  if(highlight)row.dataset.tier=highlight;
  const icon=document.createElement('b');icon.textContent=marker;
  const name=document.createElement('span');name.className='fishing-results-label';name.textContent=label;
  const value=document.createElement('strong');value.className='fishing-results-number';value.textContent=rate;
  const detail=document.createElement('small');detail.className='fishing-results-sub';detail.textContent=sub;
  row.append(icon,name,value,detail);parent.append(row);
}
function renderFinalResults(){
  if(!focusOpen||pub?.state!=='finished'||!run)return;
  const stats=buildGoldAccuracy({roster:run.roster||{},scores:pub?.scores||{},questions:run.questions||[],
    answersLog:run.answersLog||{},mode:resultsMode});
  const rate=stats.summary.rate;
  $('fishing-results-summary').textContent=`${stats.participantCount}명 참여 · ${stats.summary.correct}/${stats.summary.total}회 정답 · 전체 정답률 ${rate===null?'자료 없음':rate+'%'}`;
  const ranked=fishingRanking(pub?.scores||{});
  const sig=JSON.stringify(ranked.slice(0,3).map(s=>[s.uid,s.name,s.kg,s.avatarId]));
  if(sig!==podiumSignature){
    renderFishingPodium($('fishing-results-podium'),ranked);
    podiumSignature=sig;
  }
  $('fishing-results-podium-wrap').hidden=podiumCollapsed||!ranked.length;
  $('fishing-podium-toggle').textContent=podiumCollapsed?'🏆 시상대 펼치기':'🏆 시상대 접기';
  $('fishing-podium-toggle').disabled=!ranked.length;
  const ranks=$('fishing-results-ranking'),students=$('fishing-results-students'),questions=$('fishing-results-questions');
  ranks.replaceChildren();students.replaceChildren();questions.replaceChildren();
  ranked.forEach((s,i)=>resultsEntry(ranks,s.name||'학생',`${Number(s.kg||0).toFixed(1)} kg`,
    `정답 ${Number(s.correct||0)}회 / 풀이 ${Number(s.answered||0)}회 · Lv.${Number(s.level||1)}`,
    i<3?['🥇','🥈','🥉'][i]:`${i+1}위`));
  stats.students.forEach((s,i)=>resultsEntry(students,s.name, s.rate===null?'—':`${s.rate}%`,
    `${s.correct}/${s.total}회 정답 · 실제 풀이 ${s.attempts}회`,`${i+1}`,s.tier));
  stats.questions.forEach(q=>resultsEntry(questions,`${q.number}번. ${q.prompt}`,q.rate===null?'—':`${q.rate}%`,
    `${q.correct}/${q.total}회 정답 · 참여 ${q.students}명`,`${q.number}`,q.tier));
  $('fishing-results-student-note').textContent=resultsMode==='first'?'같은 문항의 첫 풀이만 계산합니다.':'반복해서 푼 답안도 모두 계산합니다.';
}
function focus(open){
  focusOpen=Boolean(open);$('fishing-focus').hidden=!focusOpen;
  document.body.classList.toggle('quiz-stage-active',focusOpen);
  if(!focusOpen){$('fishing-focus-penalty').hidden=true;$('fishing-focus').classList.remove('fishing-shrunken');}
  if(focusOpen){render();appendCatchFeed();if(pub?.penaltyEvent)showTeacherPenalty(pub.penaltyEvent,true);}
}
function render(){
  const active=Boolean(code&&(mode==='fishing'||room?.meta?.mode==='fishing'));
  $('fishing-panel').hidden=!active;
  if(!active){teacherBgm.setPlaying(false);return;}
  const phase=pub?.state||'lobby';
  teacherBgm.setPlaying(phase==='playing'&&!pub?.pauseStartedAt);
  $('fishing-focus-audio').textContent=teacherBgm.isEnabled?'🔊 BGM 끄기':'🔈 BGM 켜기';
  $('fishing-focus-audio').setAttribute('aria-pressed',String(teacherBgm.isEnabled));
  $('fishing-host-badge').textContent=({lobby:'대기 중',ready:'시작 준비',playing:'진행 중',finished:'종료'})[phase]||'대기 중';
  $('fishing-host-room').textContent=code?`${code} · ${room?.meta?.title||'게임방'} · ${room?.meta?.setTitle||'문제 미선택'}`:'게임방을 선택해 주세요.';
  $('fishing-prepare').disabled=!rights||operation||!!run||!room?.meta?.setId||room.meta.state==='ended';
  $('fishing-start').disabled=!rights||operation||!run||phase!=='ready';
  $('fishing-end').disabled=!rights||operation||phase!=='playing';
  $('fishing-pause').disabled=!rights||operation||phase!=='playing';
  $('fishing-pause').textContent=pub?.pauseStartedAt?'▶️ 계속하기':'⏸️ 일시정지';
  $('fishing-focus-pause').disabled=$('fishing-pause').disabled;
  $('fishing-focus-pause').textContent=$('fishing-pause').textContent;
  $('fishing-focus-end').disabled=$('fishing-end').disabled;
  $('fishing-export').disabled=!run;
  $('fishing-focus-export').disabled=$('fishing-export').disabled;
  $('fishing-rules').hidden=rights;
  const sec=phase==='playing'?(Number(pub?.endsAt||0)-(Number(pub?.pauseStartedAt)||serverNow()))/1000:phase==='ready'?Number(run?.durationSec||0):0;
  $('fishing-host-clock').textContent=formatClock(sec);
  $('fishing-host-count').textContent=`${Object.keys(pub?.scores||{}).length}명`;
  $('fishing-host-solved').textContent=`${Object.values(pub?.scores||{}).reduce((n,s)=>n+Number(s.answered||0),0)}회 풀이`;
  const list=$('fishing-host-ranking');list.replaceChildren();
  fishingRanking(pub?.scores).forEach((s,i)=>{
    const row=document.createElement('div');row.className='fishing-rank-row';
    const left=document.createElement('span');left.textContent=`${i<3?['🥇','🥈','🥉'][i]:i+1+'위'}  ${s.name||'학생'} · 루어 ${s.level}단계 · 🎣 ${s.durability}/5`;
    const right=document.createElement('strong');right.textContent=`${Number(s.kg||0).toFixed(1)} kg`;
    row.append(left,right);list.append(row);
  });
  if(!list.children.length)list.textContent='게임을 준비하면 학생 순위가 표시됩니다.';
  renderMonitor('fishing-host-monitor');
  if(focusOpen){
    $('fishing-focus-room').textContent=$('fishing-host-room').textContent;
    $('fishing-focus-clock').textContent=$('fishing-host-clock').textContent;
    $('fishing-focus-count').textContent=$('fishing-host-count').textContent+' 참여';
    $('fishing-focus-solved').textContent=$('fishing-host-solved').textContent;
    $('fishing-focus-pending').textContent='채점 대기 '+Object.entries(states||{}).filter(([id,st])=>st?.phase==='question'&&Boolean(answers?.[id]?.[st.nonce])).length+'명';
    const finished=phase==='finished';
    $('fishing-focus-live').hidden=finished;
    $('fishing-focus-results').hidden=!finished;
    $('fishing-focus').querySelector('.fishing-focus-header h2').textContent=finished?'🏆 피싱 프렌지 최종 결과':'🎣 실시간 낚시 현황';
    if(finished)renderFinalResults();
    else{const focusRanks=$('fishing-focus-ranking');focusRanks.replaceChildren(...Array.from(list.children).map(row=>row.cloneNode(true)));}
  }
}
function watch(){
  if(!teacher||!code||!rights)return;
  const c=code;
  for(const [key,path] of [['room',`v2/rooms/${c}`],['run',`v5/privateRuns/${c}`],['pub',`v5/public/${c}`],['states',`v5/memberState/${c}`],['actions',`v5/actions/${c}`],['answers',`v5/answers/${c}`]]){
    subs.push(onValue(ref(db,path),snap=>{
      if(code!==c)return;
      const val=snap.val();
      if(key==='room')room=val;
      else if(key==='run')run=val;
      else if(key==='pub'){const previous=pub;pub=val;updateCatchEvents(previous,pub);if(pub?.penaltyEvent)showTeacherPenalty(pub.penaltyEvent);}
      else if(key==='states')states=val||{};
      else if(key==='actions')actions=val||{};
      else if(key==='answers')answers=val||{};
      if(['room','run','pub','states','answers'].includes(key))render();
      void pump();
    },err=>status('피싱 프렌지 데이터 읽기 실패: '+formatError(err),true)));
  }
}
async function selectRoom(next,hint=''){
  if(code===next&&mode===hint)return;
  stop();code=next;mode=hint;render();
  if(!teacher||!code)return;
  const stamp=++authVersion;
  status('Firebase v5 권한을 확인하고 있습니다.');
  try{
    await get(ref(db,'v5/versionCheck'));
    if(stamp!==authVersion||!teacher||!code)return;
    rights=true;watch();render();status('피싱 프렌지 사용 준비 완료! 먼저 학생들이 입장하면 게임 준비를 눌러 주세요.');
  }catch(err){if(stamp===authVersion)status('v5 통합 보안 규칙을 Firebase에 게시해야 합니다: '+formatError(err),true);}
}
function questionsFromSet(source){
  return Object.values(source?.questions||{}).sort((a,b)=>a.number-b.number).map(q=>({
    number:Number(q.number),prompt:String(q.prompt||''),type:q.type,timeLimit:Number(q.timeLimit)||30,
    options:optionsArray(q.options),correctIndex:Number(q.correctIndex||0),
    ...(q.imageUrl?{imageUrl:normalizeQuestionImage(q.imageUrl,new URL('./',location.href).href)}:{})
  }));
}
function makeCast(uid,index,score,previous=null){
  const deck=run?.decks?.[uid]||[],questions=Array.isArray(run?.questions)?run.questions:Object.values(run?.questions||{});
  const qIndex=continuingGoldQuestionIndex(deck,index,questions.length,uid+':'+String(run?.createdAt||''));
  const q=questions[qIndex];
  if(!q)return {phase:'waiting',nonce:`done_${index}`,sequence:index,questionIndex:-1};
  const optionHistory={...(previous?.optionHistory||{})};
  const shuffled=q.type==='typing'?null:shuffleGoldChoices(q.options,optionHistory[qIndex],Math.random,q.correctIndex);
  if(shuffled)optionHistory[qIndex]=shuffled.history;
  return {phase:'cast',phaseAt:serverNow(),nonce:`f${index}_${crypto.randomUUID().slice(0,12)}`,sequence:index,questionIndex:qIndex,
    number:q.number,prompt:q.prompt,type:q.type,imageUrl:q.imageUrl||'',
    options:shuffled?shuffled.options:[],...(shuffled?{optionOrder:shuffled.optionOrder}:{}),optionHistory,
    upgrade:Number(score.progress||0)>=Number(score.nextUpgradeAt||3)};
}
async function prepare(){
  if(operation||!rights||run||room?.meta?.mode!=='fishing'||!room.meta.setId)return;
  operation=true;render();recentCatches=[];teacherPenaltyId='';
  try{
    const source=(await get(ref(db,`v1/questionSets/${room.meta.setId}`))).val();
    const questions=questionsFromSet(source);
    if(!questions.length)throw Error('선택한 문제 세트가 비어 있습니다.');
    const members=(await get(ref(db,`v2/rooms/${code}/members`))).val()||{};
    const roster=Object.fromEntries(Object.entries(members).filter(([,v])=>v?.profile?.name&&Object.keys(v.connections||{}).length).map(([uid,v])=>[uid,v.profile.name]));
    if(!Object.keys(roster).length)throw Error('학생을 1명 이상 입장시켜 주세요.');
    const durationSec=Number($('fishing-duration').value)*60;
    if(!confirm(`${Object.keys(roster).length}명 / ${questions.length}문항 / ${durationSec/60}분으로 피싱 프렌지를 준비할까요?`))return;
    const decks=Object.fromEntries(Object.keys(roster).map(uid=>[uid,makeShuffleBag(questions.length)]));
    const scores=Object.fromEntries(Object.entries(roster).map(([uid,name])=>[uid,freshScore(name,members[uid]?.profile?.avatarId||'a01')]));
    await update(ref(db),{
      [`v5/privateRuns/${code}`]:{setId:room.meta.setId,title:source.title||'피싱 프렌지',questions,decks,roster,durationSec,createdAt:serverTimestamp()},
      [`v5/public/${code}`]:{state:'ready',durationSec,scores,title:room.meta.title||'피싱 프렌지',lastPenaltyAt:0,createdAt:serverTimestamp()},
      [`v2/rooms/${code}/meta/state`]:'locked',
      [`v2/hostRooms/${teacher.uid}/${code}/state`]:'locked'
    });
    status('준비 완료! 모든 학생이 입장했는지 확인하고 시작을 눌러 주세요.');
  }catch(err){status('준비 실패: '+formatError(err),true);}finally{operation=false;render();}
}
async function start(){
  if(operation||!run||pub?.state!=='ready')return;
  operation=true;render();
  // A direct teacher click grants browser audio permission before Firebase awaits.
  teacherBgm.setPlaying(true);
  try{
    const endsAt=serverNow()+Number(run.durationSec||420)*1000;
    const patches={
      [`v5/public/${code}/state`]:'playing',
      [`v5/public/${code}/startedAt`]:serverTimestamp(),
      [`v5/public/${code}/endsAt`]:endsAt
    };
    for(const [uid,name] of Object.entries(run.roster||{})){
      const old=pub?.scores?.[uid];
      if(!old)continue;
      patches[`v5/memberState/${code}/${uid}`]=makeCast(uid,0,old);
    }
    await update(ref(db),patches);
    focus(true);
    status('낚시를 시작했습니다! 상황판에서 일시정지·재개와 종료를 관리할 수 있습니다.');
  }catch(err){teacherBgm.setPlaying(false);status('시작 실패: '+formatError(err),true);}finally{operation=false;render();}
}
function publicFishingLearning(record){
  const common={roster:record.roster||{},questions:record.questions||[],answersLog:record.answersLog||{}};
  const summarize=mode=>{
    const analysis=buildGoldAccuracy({...common,mode});
    return {questions:analysis.questions.map(({number,prompt,correct,total,rate,students})=>({number,prompt,correct,total,rate,students}))};
  };
  return {version:1,first:summarize('first'),all:summarize('all')};
}
async function publishFishingResults(c,{endGame=false}={}){
  if(!c||!teacher)return;
  const [recordSnap,publicSnap]=await Promise.all([get(ref(db,'v5/privateRuns/'+c)),get(ref(db,'v5/public/'+c))]);
  if(c!==code)return;
  const record=recordSnap.val(),current=publicSnap.val();
  if(!record||!current||!['playing','finished'].includes(current.state))return;
  if(current.state==='finished'&&current.learningResults)return;
  const changes={learningResults:publicFishingLearning(record)};
  if(endGame&&current.state==='playing'){changes.state='finished';changes.finishedAt=serverTimestamp();}
  await update(ref(db,'v5/public/'+c),changes);
}

async function toggleGamePause(){
 if(!code||operation||!pub||pub.state!=='playing')return;
 operation=true;
 try{
  for(let i=0;i<125&&working;i++)await new Promise(r=>setTimeout(r,40));
  if(working)throw Error('처리 중인 답안이 있습니다. 다시 눌러 주세요.');
  const c=code;
  const snap=await get(ref(db,'v5/public/'+c)),live=snap.val();
  if(c!==code||live?.state!=='playing')throw Error('게임이 이미 종료되었거나 방이 바뀌었습니다.');
  if(!live.pauseStartedAt){
   await update(ref(db,'v5/public/'+c),{pauseStartedAt:serverNow()});
   status('게임을 일시정지했습니다.');
  }else{
   const delta=Math.max(0,serverNow()-Number(live.pauseStartedAt));
   const changes={['v5/public/'+c+'/pauseStartedAt']:null,['v5/public/'+c+'/endsAt']:Number(live.endsAt||0)+delta};
   const membersSnap=await get(ref(db,'v5/memberState/'+c));
   for(const [uid,state] of Object.entries(membersSnap.val()||{})){
    if(state?.phase==='bite'&&Number(state.biteAt||0)>0)
     changes['v5/memberState/'+c+'/'+uid+'/biteAt']=Number(state.biteAt)+delta;
   }
   if(Number(live.lastPenaltyAt||0)>0)changes['v5/public/'+c+'/lastPenaltyAt']=Number(live.lastPenaltyAt)+delta;
   await update(ref(db),changes);
   status('일시정지를 해제하고 게임을 재개했습니다.');
  }
 }catch(e){status('일시정지 처리 오류: '+formatError(e),true);}
 finally{operation=false;render();}
}
async function finish(){
  if(operation||pub?.state!=='playing'||pub?.pauseStartedAt)return;
  operation=true;
  try{
    for(let i=0;i<100&&working;i++)await new Promise(resolve=>setTimeout(resolve,40));
    if(working)throw Error('진행 중인 채점이 완료되지 않았습니다. 다시 종료해 주세요.');
    const c=code;
    const [latestAnswers,latestActions,latestStates]=await Promise.all([
      get(ref(db,'v5/answers/'+c)),get(ref(db,'v5/actions/'+c)),get(ref(db,'v5/memberState/'+c))
    ]);
    if(c!==code)throw Error('방이 변경되었습니다.');
    answers=latestAnswers.val()||{};actions=latestActions.val()||{};states=latestStates.val()||{};
    await pump();
    // Publish only aggregate question accuracy; answer logs remain teacher-only.
    await publishFishingResults(c,{endGame:true});
    status('피싱 프렌지 종료! 학생에게 개인 정답률과 문항별 집계가 표시됩니다.');
  }catch(err){status('종료 실패: '+formatError(err),true);}finally{operation=false;render();}
}
async function handleAction(uid,state,type){
  if(pub?.pauseStartedAt)return;
  const now=serverNow();
  if(type==='hook'&&now<Number(state.biteAt||Infinity))return;
  const expected=type==='cast'?'cast':type==='hook'?'bite':'result';
  const nextPhase=type==='cast'?'bite':type==='hook'?'question':'cast';
  // Prepare a new state only when the student explicitly continues after the result.
  const score=pub?.scores?.[uid];
  if(type==='next'&&!score)return;
  const draft=type==='next'?makeCast(uid,Number(state.sequence||0)+1,score,state):null;
  const nextAt=now+1000+Math.floor(Math.random()*2001);
  await runTransaction(ref(db,`v5/memberState/${code}/${uid}`),current=>{
    if(!current||current.nonce!==state.nonce||current.phase!==expected)return;
    if(type==='next')return draft;
    return {...current,phase:nextPhase,phaseAt:now,...(type==='cast'?{biteAt:nextAt}:{})};
  },{applyLocally:false});
}
async function handleAnswer(uid,state,answer){
  if(!answer?.value||!run?.questions?.[state.questionIndex])return;
  const q=run.questions[state.questionIndex],nonce=state.nonce;
  const correct=verifyGoldAnswer(q,answer.value,state.optionOrder);
  // Re-create the same random sequence on every transaction retry.
  const randomSeed=new Uint32Array(1);crypto.getRandomValues(randomSeed);
  const seed=randomSeed[0];
  const seededRandom=()=>{let s=seed>>>0;return ()=>{s=(Math.imul(1664525,s)+1013904223)>>>0;return s/4294967296;};};
  const now=serverNow();
  const tx=await runTransaction(ref(db,`v5/public/${code}`),current=>{
    if(!current||current.state!=='playing'||current.pauseStartedAt||Number(answer.at||0)>Number(current.endsAt||0)+200||Number(answer.at||0)<Number(current.startedAt||0)-200)return;
    const score=current.scores?.[uid];
    if(!score||score.lastAnswerNonce===nonce)return;
    const rng=seededRandom();
    const last=Number(current.lastPenaltyAt||0);
    const canPenalty=Object.keys(current.scores||{}).length>1&&now>=last+FISHING_PENALTY_COOLDOWN_MS;
    const {score:next,result}=resolveCatch(score,{correct,upgrade:!!state.upgrade,canPenalty,rng});
    next.lastAnswerNonce=nonce;next.lastResult={...result,nonce};
    const updated={...current,scores:{...current.scores,[uid]:next}};
    if(result.type==='penalty'){
      updated.lastPenaltyAt=now;
      updated.penaltyEvent={id:`${uid}_${nonce}`,actorUid:uid,effect:result.effect,at:now,durationMs:FISHING_PENALTY_DURATION_MS};
    }
    return updated;
  },{applyLocally:false});
  const saved=tx.snapshot.val()?.scores?.[uid];
  if(!saved||saved.lastAnswerNonce!==nonce){
    // The previous transaction may have completed before the browser reconnected.
    const remote=(await get(ref(db,`v5/public/${code}/scores/${uid}`))).val();
    if(remote?.lastAnswerNonce!==nonce)return;
    await publishResult(uid,state,q,answer,remote,correct);return;
  }
  await publishResult(uid,state,q,answer,saved,correct);
}
async function publishResult(uid,state,q,answer,score,correct){
  if(score.lastAnswerNonce!==state.nonce)return;
  const correctAnswer=!correct?(q.type==='typing'
    ?q.options.filter(Boolean).join(' / ')
    :`${displayedGoldCorrectIndex(q,state.optionOrder)}번 · ${q.options[Number(q.correctIndex)-1]||''}`):'';
  const next={...state,phase:'result',phaseAt:serverNow(),result:{...score.lastResult,...(!correct?{correctAnswer}:{})}};
  await update(ref(db),{
    [`v5/memberState/${code}/${uid}`]:next,
    [`v5/privateRuns/${code}/answersLog/${uid}/${state.nonce}`]:{
      questionNumber:q.number,questionIndex:state.questionIndex,correct,
      value:String(answer.value),upgrade:Boolean(state.upgrade),at:Number(answer.at)||serverNow()
    }
  });
}
function nextJob(seen){
  for(const uid of Object.keys(run?.roster||{})){
    const state=states?.[uid];if(!state?.nonce)continue;
    const action=actions?.[uid]?.[state.nonce]||{};
    const answer=answers?.[uid]?.[state.nonce];
    const key=`${uid}/${state.nonce}/${state.phase}`;
    if(seen.has(key))continue;
    if(state.phase==='cast'&&action.cast)return {uid,state,type:'cast',key};
    if(state.phase==='bite'&&action.hook&&serverNow()>=Number(state.biteAt||Infinity))return {uid,state,type:'hook',key};
    if(state.phase==='question'&&answer)return {uid,state,type:'answer',answer,key};
    if(state.phase==='result'&&action.next)return {uid,state,type:'next',key};
  }
  return null;
}
async function pump(){
  if(working||!rights||!run||!code||pub?.state!=='playing'||pub?.pauseStartedAt)return;
  working=true;const seen=new Set();
  try{
    const limit=Math.max(40,Object.keys(run.roster||{}).length*4);
    for(let i=0;i<limit;i++){
      const job=nextJob(seen);if(!job)break;seen.add(job.key);
      try{
        if(job.type==='answer')await handleAnswer(job.uid,job.state,job.answer);
        else await handleAction(job.uid,job.state,job.type);
      }catch(err){status(`학생 처리 오류 (${job.type}): `+formatError(err),true);}
    }
  }finally{working=false;}
}
function exportCsv(){
  if(!run)return;
  const rows=[['학생','문항 번호','제출 답','정답 여부','강화 문제','낚싯대 결과','현재 총무게(kg)']];
  for(const [uid,name] of Object.entries(run.roster||{})){
    for(const log of Object.values(run.answersLog?.[uid]||{}))rows.push([name,log.questionNumber,log.value,log.correct?'정답':'오답',log.upgrade?'예':'아니오','',pub?.scores?.[uid]?.kg||0]);
  }
  const text='\ufeff'+rows.map(r=>r.map(escapeCsv).join(',')).join('\r\n');
  const url=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download=`퍼플킷_피싱프렌지_${code}.csv`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
window.addEventListener('quizlab-room-open',event=>{void selectRoom(event.detail?.code||'',event.detail?.mode||'');});
window.addEventListener('quizlab-room-meta',event=>{
  if(event.detail?.code===code&&event.detail.meta){room={...(room||{}),meta:event.detail.meta};mode=event.detail.meta.mode||mode;render();}
});
if(auth)onAuthStateChanged(auth,user=>{
  teacher=user?.providerData?.some(x=>x.providerId==='google.com')?user:null;
  if(teacher&&code){const previous=code;code='';void selectRoom(previous,mode);}else if(!teacher){stop();render();}
});
if(db)onValue(ref(db,'.info/serverTimeOffset'),snap=>{offset=Number(snap.val()||0);});
$('fishing-prepare').addEventListener('click',()=>void prepare());
$('fishing-start').addEventListener('click',()=>void start());
for(const track of FISHING_TRACKS){
 const option=document.createElement('option');option.value=track.id;option.textContent=track.name;
 $('fishing-focus-track').append(option);
}
$('fishing-focus-track').value=teacherBgm.trackId;
$('fishing-focus-volume').value=String(teacherBgm.volume);
$('fishing-focus-track').addEventListener('change',e=>teacherBgm.setTrack(e.target.value));
$('fishing-focus-volume').addEventListener('input',e=>teacherBgm.setVolume(e.target.value));
$('fishing-focus-audio').addEventListener('click',()=>{
 teacherBgm.setEnabled(!teacherBgm.isEnabled);
 teacherBgm.setPlaying(pub?.state==='playing'&&!pub?.pauseStartedAt);
 render();
});
$('fishing-focus-open').addEventListener('click',()=>focus(true));
$('fishing-focus-close').addEventListener('click',()=>focus(false));
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&focusOpen)focus(false);});
$('fishing-pause').addEventListener('click',()=>void toggleGamePause());
 $('fishing-focus-pause').addEventListener('click',()=>void toggleGamePause());
 $('fishing-focus-end').addEventListener('click',()=>{if(confirm('피싱 프렌지를 지금 종료할까요?'))void finish();});
 $('fishing-focus-export').addEventListener('click',exportCsv);
$('fishing-end').addEventListener('click',()=>{if(confirm('피싱 프렌지를 지금 종료할까요?'))void finish();});
$('fishing-export').addEventListener('click',exportCsv);
$('fishing-results-mode').addEventListener('change',event=>{resultsMode=event.target.value==='all'?'all':'first';renderFinalResults();});
$('fishing-podium-toggle').addEventListener('click',()=>{podiumCollapsed=!podiumCollapsed;renderFinalResults();});
$('fishing-copy-rules').addEventListener('click',async()=>{
  if(!teacher){status('교사 로그인이 필요합니다.',true);return;}
  try{await navigator.clipboard.writeText(makeRulesV6(teacher.uid));status('v6 통합 규칙을 복사했습니다. Firebase Realtime Database 규칙에 게시해 주세요.');}
  catch(err){status('복사 실패: '+formatError(err),true);}
});
$('fishing-download-rules').addEventListener('click',()=>{
  if(!teacher)return;
  const url=URL.createObjectURL(new Blob([makeRulesV6(teacher.uid)],{type:'application/json;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download='database.rules.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
setInterval(()=>{
  if(pub?.state==='playing'){
    const left=(Number(pub.endsAt||0)-(Number(pub.pauseStartedAt)||serverNow()))/1000;
    $('fishing-host-clock').textContent=formatClock(left);
    if(focusOpen)$('fishing-focus-clock').textContent=formatClock(left);
    if(!pub.pauseStartedAt){if(left<=-1.5&&!operation&&!working)void finish();else void pump();}
  }
},250);
// Keep teacher fish animations entirely local: no extra polling or database subscriptions.
render();

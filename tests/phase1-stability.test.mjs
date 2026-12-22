import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeShuffleBag,continuingGoldQuestionIndex} from '../js/gold-core.js';
import {scoreRacingAnswer,racingScore,RACING_REWARDS} from '../js/racing-game-core.js';
const load=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('three individual-play modes continue after question 120 without a hard limit',()=>{
 for(const mode of ['gold','fishing','racing']){
  const host=load('js/'+mode+'-host'+(mode==='racing'?'-game':'')+'.js');
  assert.match(host,/continuingGoldQuestionIndex\(deck,/);
 }
 for(const count of [1,2,3,10,11,20,50]){
  const deck=makeShuffleBag(count,120,()=>0.41);
  const window=Math.min(10,count-1);
  let recent=window?deck.slice(-window):[];
  for(let seq=120;seq<350;seq++){
   const idx=continuingGoldQuestionIndex(deck,seq,count,'student:game');
   assert.ok(Number.isInteger(idx)&&idx>=0&&idx<count);
   assert.equal(idx,continuingGoldQuestionIndex(deck,seq,count,'student:game'));
   assert.equal(recent.includes(idx),false,'recent question repeat with count='+count);
   recent=window?[...recent,idx].slice(-window):[];
  }
 }
});

test('racing score applies the same nonce at most once',()=>{
 const first=scoreRacingAnswer(racingScore('tester','car1'),{correct:true,nonce:'n1',finishMeters:20,at:100,reward:RACING_REWARDS[0]});
 assert.equal(first.answered,1);
 assert.equal(scoreRacingAnswer(first,{correct:true,nonce:'n1',finishMeters:20,at:200,reward:RACING_REWARDS[0]}),null);
});

test('student teacher-kick cleans up game state and session without re-entering the room',()=>{
 const join=load('js/join.js');
 assert.match(join,/if\(activeUser&&!roster\[activeUser\.uid\]\?\.profile\)/);
 assert.match(join,/void leaveRoom\(false\)/);
 assert.match(join,/sessionStorage\.removeItem\(SESSION_KEY\)/);
 assert.match(join,/await onDisconnect\(old\)\.cancel\(\)/);
});

test('teacher kick deletes member and its owned name claims together',()=>{
 const rooms=load('js/rooms.js');
 assert.match(rooms,/\[\x60members\/\$\{uid\}\x60\]:null/);
 assert.match(rooms,/nameClaims\/\$\{owned\}/);
 assert.match(rooms,/await update\(ref\(db,\x60v2\/rooms\/\$\{code\}\x60\),changes\)/);
});

test('public student results do not include private answer keys or student-level answer logs',()=>{
 const gold=load('js/gold-analytics.js');
 assert.match(gold,/makeGoldPublicLearningResults/);
 assert.doesNotMatch(gold.slice(gold.indexOf('export function makeGoldPublicLearningResults')),/answersLog\s*:/);
 const racing=load('js/racing-host-game.js');
 assert.match(racing,/Only aggregate question statistics are public/);
 const fishing=load('js/fishing-host.js');
 assert.match(fishing,/return \{version:1,first:summarize\('first'\),all:summarize\('all'\)\}/);
});

test('Firebase rules protect answer keys and limit member state to teacher / owner',()=>{
 const rules=JSON.parse(load('database.rules.json')).rules;
 for(const version of ['v3','v4','v5','v6']){
  const priv=rules[version]?.privateRuns?.['$code'];
  assert.ok(priv,'privateRuns rules absent: '+version);
  assert.ok(priv['.read'].includes('google.com'),'private key must be teacher-only');
  assert.ok(!priv['.read'].includes('anonymous'),'private key anonymous access rejected');
 }
 for(const version of ['v4','v5','v6']){
  const member=rules[version]?.memberState?.['$code'];
  assert.ok(member,'memberState rules absent: '+version);
  assert.ok(!String(member['.read']||'').includes('anonymous'),'anonymous access at parent would reveal other students');
  const own=member['$uid'];
  assert.ok(own&&String(own['.read']).includes('$uid'),'individual memberState requires owner uid');
 }
});

console.log('Purplekit phase1 unit and static regression checks passed.');

// Execute the real Gold queue and transaction handlers against a deterministic
// in-memory database. No production student data or credentials.
import {createContext,runInContext} from 'node:vm';
import {verifyGoldAnswer,displayedGoldCorrectIndex,originalGoldChoiceIndex,applyGoldOutcome,validGoldTarget} from '../js/gold-core.js';
function goldQueueFixture(count,{rewards=2,failOnce=false}={}){
 const source=load('js/gold-host.js');
 const code='123456',now=Date.now(),uids=Array.from({length:count},(_,i)=>'s'+i);
 const roster=Object.fromEntries(uids.map(uid=>[uid,uid]));
 const states=Object.fromEntries(uids.map((uid,i)=>[uid,{nonce:'n'+i,phase:i<rewards?'target':'question',questionIndex:0,sequence:0,optionOrder:[1,2],...(i<rewards?{pendingOutcome:i===0?{type:'steal',fraction:.5}:{type:'swap'},targetChoice:1,targetDeadline:now-1000}:{})}]));
 const scores=Object.fromEntries(uids.map(uid=>[uid,{name:uid,gold:100,answered:0,correct:0}]));
 const answers=Object.fromEntries(uids.slice(rewards).map((uid,i)=>[uid,{[states[uid].nonce]:{value:'1',at:now-(count-i)*10}}]));
 // Reverse timestamp ordering vs roster for FIFO assertion.
 for(const [i,uid] of uids.slice(rewards).entries())answers[uid][states[uid].nonce].at=now-1000-i;
 const order=[],logs={},published={},errors=[];
 let activeAnswers=0,maxAnswers=0,writes=0,failed=false,overlap=false,metrics=0;
 const clone=x=>structuredClone(x);
 const sleep=()=>new Promise(r=>setImmediate(r));
 const snap=x=>({val:()=>clone(x)});
 const ctx=createContext({code,queueEpoch:0,processingKeys:new Set(),processLock:false,ready:true,operation:false,GOLD_PARALLEL_GRADERS:4,
  run:{roster,questions:[{number:1,type:'multiple_choice',options:['yes','no'],correctIndex:1}]},pub:{state:'playing',scores},states,answers,picks:{},targets:rewards?{s0:{n0:{targetUid:'s2'}},s1:{n1:{targetUid:'s0'}}}:{},offset:0,
  Date,performance,Math,Object,Set,Map,Promise,console,db:{},ref:(_db,path='')=>path,get:async path=>snap(scores[path.split('/').at(-1)]),
  verifyGoldAnswer,displayedGoldCorrectIndex,originalGoldChoiceIndex,applyGoldOutcome,validGoldTarget,
  pickTarget:()=>'',serverTimestamp:()=>now,formatError:String,notify:e=>errors.push(e),recordGradeTiming:()=>metrics++,
  nextQuestionFor:(_uid,seq,old)=>({...old,phase:'question',nonce:'next'+seq,sequence:seq}),
  runTransaction:async(path,fn)=>{
   const uid=path.split('/').at(-1),reward=uid==='scores';
   if(reward){if(activeAnswers)overlap=true;order.push('reward');await sleep();const n=fn(clone(scores));if(n)Object.assign(scores,n);return {snapshot:snap(scores)};}
   order.push(uid);activeAnswers++;maxAnswers=Math.max(maxAnswers,activeAnswers);
   await sleep();const n=fn(clone(scores[uid]));if(n)scores[uid]=n;
   return {snapshot:snap(scores[uid])};
  },
  update:async(path,changes)=>{
   writes++;await sleep();
   const answerPath=Object.keys(changes).find(k=>k.includes('/answersLog/'));
   if(answerPath){
    activeAnswers--;
    if(failOnce&&!failed){failed=true;throw Error('simulated disconnected write');}
    logs[answerPath]=changes[answerPath];
   }
   Object.assign(published,clone(changes));
   for(const [k,v] of Object.entries(changes))if(k.includes('/memberState/'))states[k.split('/').at(-1)]=clone(v);
  }
 });
 const block=source.slice(source.indexOf('async function processAnswer('),source.indexOf('\nfunction clockTick()'));
 runInContext(block,ctx);
 return {ctx,scores,states,answers,order,logs,published,errors,run:expr=>runInContext(expr,ctx),stats:()=>({maxAnswers,writes,overlap,metrics,activeAnswers})};
}
test('Gold queue handles 21 and 30 students with limited parallel answers, FIFO and exclusive payouts',async()=>{
 for(const count of [21,30]){
  const f=goldQueueFixture(count);
  await f.run('pump()');
  assert.equal(f.stats().maxAnswers,4);
  assert.equal(f.stats().overlap,false);
  assert.equal(f.stats().activeAnswers,0);
  assert.equal(Object.keys(f.logs).length,count-2);
  assert.equal(f.stats().metrics,count-2);
  assert.deepEqual(f.order.slice(0,6),['reward','s'+(count-1),'s'+(count-2),'s'+(count-3),'s'+(count-4),'reward']);
  for(let i=2;i<count;i++){assert.equal(f.scores['s'+i].answered,1);assert.equal(f.scores['s'+i].correct,1);assert.equal(f.scores['s'+i].gold,i===2?50:100);}
  assert.equal(f.scores.s0.gold,100);assert.equal(f.scores.s1.gold,150);
  assert.equal(Object.values(f.scores).reduce((sum,s)=>sum+s.gold,0),count*100);
  await f.run('pump()');
  assert.equal(Object.keys(f.logs).length,count-2);
 }
});
test('Gold retry after score succeeded but state/log failed does not count answer twice',async()=>{
 const f=goldQueueFixture(5,{rewards:0,failOnce:true});
 await f.run('pump()');
 assert.equal(f.errors.length,1);
 assert.equal(Object.keys(f.logs).length,4);
 await f.run('pump()');
 assert.equal(Object.keys(f.logs).length,5);
 for(const s of Object.values(f.scores)){assert.equal(s.answered,1);assert.equal(s.correct,1);assert.equal(s.gold,100);}
});
test('Gold pause/finish stops scheduling new work, then explicit drain completes accepted answers',async()=>{
 const f=goldQueueFixture(21,{rewards:0});
 const first=f.run('pump()');
 f.ctx.operation=true;
 await first;
 assert.equal(Object.keys(f.logs).length,4);
 await f.run('pump()');
 assert.equal(Object.keys(f.logs).length,4);
 await f.run('pump({drain:true})');
 assert.equal(Object.keys(f.logs).length,21);
 assert.equal(f.stats().overlap,false);
});
test('Gold room switch stops old batch before it can publish into a different room',async()=>{
 const f=goldQueueFixture(21,{rewards:0});
 const first=f.run('pump()');
 f.ctx.code='654321';f.ctx.queueEpoch++;f.ctx.processLock=false;
 await first;
 assert.equal(Object.keys(f.logs).length,0);
 assert.equal(f.order.length,4);
 assert.equal(f.ctx.processLock,false);
});

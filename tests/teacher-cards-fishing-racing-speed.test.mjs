import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runRacingGradeBatch} from '../js/racing-grade-batch.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('20 simultaneous answers are graded exactly once with at most four in flight',async()=>{
 const items=Array.from({length:20},(_,i)=>i),seen=[],perUser=new Set();
 let inFlight=0,peak=0;
 await runRacingGradeBatch(items,4,()=>true,async item=>{
  assert.equal(perUser.has(item),false);
  perUser.add(item);inFlight++;peak=Math.max(peak,inFlight);
  await new Promise(resolve=>setTimeout(resolve,5));
  inFlight--;seen.push(item);
 });
 assert.equal(seen.length,20);
 assert.equal(perUser.size,20);
 assert.equal(peak,4);
});
test('a stopped game stops scheduling the unstarted answers',async()=>{
 const items=Array.from({length:25},(_,i)=>i),seen=[];
 let active=true;
 await runRacingGradeBatch(items,4,()=>active,async item=>{
  seen.push(item);
  active=false;
  await Promise.resolve();
 });
 assert.ok(seen.length<=4);
 assert.ok(seen.length>=1);
});
test('grade batch does not alter per-student answer identifiers or scoring rules',()=>{
 const host=read('js/racing-host-game.js');
 const score=read('js/racing-game-core.js');
 assert.match(host,/runRacingGradeBatch\(pending,RACING_PARALLEL_GRADERS/);
 assert.match(host,/const RACING_PARALLEL_GRADERS=4/);
 assert.match(host,/runTransaction\(scoreRef,current=>scoreRacingAnswer/);
 assert.match(host,/attempted\.has\(key\)/);
 assert.match(host,/runTransaction\(ref\(db,'v6\/memberState/);
 assert.match(host,/winnerPending=\{code:c,name:score\.name\}/);
 assert.ok(host.indexOf("await runRacingGradeBatch(")<host.indexOf("await publishRaceResults(roomCode,{endRace:true})"));
 assert.match(host,/\[레이싱 채점 지연\]/);
 assert.match(score,/lastAnswerNonce===nonce/);
});
test('teacher cards enlarge avatar at left while keeping title and removal at right',()=>{
 const room=read('js/rooms.js'),styles=read('styles.css');
 assert.match(room,/createAvatarImage\(item\.avatarId,\{size:'md',decorative:true\}\)/);
 assert.match(room,/btn\.textContent='내보내기·이름 해제'/);
 assert.match(styles,/#room-detail #room-members \.student-item:not\(\.room-member-offline\)/);
 assert.match(styles,/grid-template-areas:"avatar identity" "avatar action"/);
 assert.match(styles,/width:58px/);
 assert.match(styles,/\.room-member-offline/);
});
test('teacher fishing pond is considerably smaller at desktop and mobile widths',()=>{
 const css=read('fishing.css');
 assert.match(css,/teacher focus: visibly smaller sea/);
 assert.match(css,/height:clamp\(300px,45dvh,510px\)/);
 assert.match(css,/height:clamp\(265px,42dvh,410px\)/);
 assert.match(css,/height:clamp\(255px,39dvh,390px\)/);
});
test('shorter Racing roulette does not change server-determined reward',()=>{
 const student=read('js/racing-student-game.js');
 assert.match(student,/RACING_ROULETTE_TICKS=16,RACING_ROULETTE_SETTLE_MS=850/);
 assert.match(student,/setTimeout\(step,42\+ticks\*5\)/);
 assert.match(student,/const outcome=pool\.find\(item=>item\.id===result\.reward\?\.id\)/);
 assert.match(student,/\[레이싱 답안 전송 지연\]/);
});

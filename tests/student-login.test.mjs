import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeRulesV7} from '../js/rules-v7.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const rules=JSON.parse(read('database.rules.json')).rules;

test('v7 rules generator reproduces the checked-in production rule file',()=>{
 const teacherUid=rules.v2.versionCheck['.read'].match(/auth\.uid === '([A-Za-z0-9_-]+)'/)?.[1];
 assert.ok(teacherUid);
 assert.deepEqual(JSON.parse(makeRulesV7(teacherUid)),{rules});
});

test('Google students may act only on their own UID, not on peer submissions',()=>{
 const claim=rules.v2.rooms['$code'].nameClaims['$name'];
 assert.match(claim['.write'],/auth\.uid/);
 assert.match(claim['.write'],/google\.com/);
 const profile=rules.v2.rooms['$code'].members['$uid'].profile;
 assert.match(profile['.write'],/auth\.uid === \$uid/);
 assert.match(profile['.write'],/google\.com/);
 for(const version of ['v4','v5','v6']){
  const answer=rules[version].answers['$code']['$uid'];
  assert.match(answer['.read'],/auth\.uid === \$uid/);
  assert.match(answer['.read'],/google\.com/);
  assert.match(rules[version].privateRuns['$code']['.read'],/auth\.uid ===/);
  assert.doesNotMatch(rules[version].privateRuns['$code']['.read'],/\|\|/);
 }
 for(const testKey of ['guestUpgradeCheck','googleStudentCheck']){
  assert.equal(rules.v7[testKey]['.write'],false);
  assert.match(rules.v7[testKey]['.read'],/auth != null/);
 }
 assert.match(rules.v7.googleStudentCheck['.read'],/auth\.uid !==/);
});

test('landing page and teacher room QR route to student login choices',()=>{
 assert.match(read('index.html'),/student-card" href="login\.html"/);
 assert.match(read('js/rooms.js'),/login\.html\?code=/);
 const login=read('login.html');
 for(const id of ['student-guest-start','student-google-start','student-login-feedback'])assert.match(login,new RegExp('id="'+id+'"'));
 assert.match(login,/js\/student-login\.js\?v=6\.0\.0-alpha\.27/);
 assert.match(read('join.html'),/id="join-login-change"/);
});

test('account linking preserves anonymous UID where possible and blocks Google until rules exist',()=>{
 const login=read('js/student-login.js');
 assert.match(login,/linkWithPopup\(before,provider\)/);
 assert.match(login,/auth\/credential-already-in-use/);
 assert.match(login,/get\(ref\(db,'v7\/guestUpgradeCheck'\)\)/);
 assert.match(login,/googleButton\.disabled=!ready\|\|busy\|\|!googleReady/);
 assert.match(login,/guestStart/);
 const join=read('js/join.js');
 assert.match(join,/signInAnonymously\(auth\)/);
 assert.match(join,/get\(ref\(db,'v7\/googleStudentCheck'\)\)/);
 assert.match(join,/quizlab-v2-active-room/);
});

test('login release increments version and leaves banking APIs untouched',()=>{
 const version=JSON.parse(read('version.json'));
 assert.equal(version.build,623);
 assert.equal(version.version,'6.0.0-alpha.27');
 assert.match(read('js/version.js'),/APP_BUILD = 623/);
 assert.doesNotMatch(read('js/student-login.js'),/bankBalance|withdrawMoney|transferMoney/);
});

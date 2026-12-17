import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeRulesV8} from '../js/rules-v8.js';
import {makeRulesV9} from '../js/rules-v9.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const rules=JSON.parse(read('database.rules.json')).rules;

test('v8 generator reproduces the checked-in Firebase rules without weakening v0-v7',()=>{
 const uid=rules.v2.versionCheck['.read'].match(/auth\.uid === '([A-Za-z0-9_-]+)'/)?.[1];
 assert.ok(uid);
 const {v9:stagedShop,...throughV8}=rules;
 const previous=structuredClone(throughV8);
 function unwrap(node){for(const [key,value] of Object.entries(node)){if((key==='.read'||key==='.write')&&typeof value==='string'){const end=value.indexOf(") && (!root.child('v9/schoolYear').exists()");assert.ok(end>0,'every permission must have the year gate');node[key]=value.slice(1,end);}else if(value&&typeof value==='object')unwrap(value);}}
 unwrap(previous);
 previous.v2.rooms['$code'].members['$uid'].profile.avatarId['.validate']=JSON.parse(makeRulesV8(uid)).rules.v2.rooms['$code'].members['$uid'].profile.avatarId['.validate'];
 delete previous.v2.rooms['$code'].members['$uid'].profile.backgroundId;
 assert.deepEqual(JSON.parse(makeRulesV8(uid)),{rules:previous});
 assert.deepEqual(JSON.parse(makeRulesV9(uid)),{rules});
});

test('bank custom users must have verified claims and matching UID',()=>{
 const profile=rules.v2.rooms['$code'].members['$uid'].profile;
 assert.match(profile['.write'],/auth\.uid === \$uid/);
 assert.match(profile['.write'],/bankStudent === true/);
 assert.match(profile['.write'],/auth\.uid === 'bank-' \+ auth\.token\.bankAccountId/);
 assert.match(rules.v8.bankStudentCheck['.read'],/sign_in_provider === 'custom'/);
 assert.match(rules.v8.bankStudentCheck['.read'],/bankStudent === true/);
 assert.equal(rules.v8.bankStudentCheck['.write'],false);
 assert.equal(rules.v8.bankLoginReady['.write'],false);
});

test('existing guest game and teacher/private analytics scopes remain',()=>{
 const login=read('js/student-login.js');
 assert.match(login,/signInAnonymously\(auth\)/);
 for(const v of ['v4','v5','v6']){
  const ans=rules[v].answers['$code']['$uid'];
  assert.match(ans['.read'],/auth\.uid === \$uid/);
  assert.match(ans['.read'],/anonymous/);
  assert.match(ans['.read'],/bankStudent === true/);
  const priv=rules[v].privateRuns['$code']['.read'];
  assert.doesNotMatch(priv.split(") && (!root.child('v9/schoolYear').exists()")[0],/bankStudent/);
  assert.match(priv,/schoolEpoch/);
  assert.match(priv,/google\.com/);
 }
});

test('student QR login choice and bank bridge stay student-only',()=>{
 assert.match(read('index.html'),/student-card" href="login\.html"/);
 assert.match(read('js/rooms.js'),/login\.html\?code=/);
 const html=read('login.html');
 for(const id of ['student-guest-start','student-bank-start','student-login-feedback'])assert.match(html,new RegExp('id="'+id+'"'));
 assert.doesNotMatch(html,/id="student-google-start"/);
 const bank=read('bank-auth-appscript/Code.gs');
 assert.match(bank,/STUDENT_ID:\/\^501/);
 assert.match(bank,/account\.role!=='STUDENT'/);
 assert.match(bank,/account\.password!==pw/);
 assert.match(bank,/getDisplayValues\(\)/);
 assert.match(bank,/bankStudent:true/);
 assert.doesNotMatch(read('js/student-login.js'),/PRIVATE_KEY|admin001|admin002/);
});

test('custom student accounts are admitted only when v8 published',()=>{
 const join=read('js/join.js');
 assert.match(join,/get\(ref\(db,'v8\/bankStudentCheck'\)\)/);
 assert.match(join,/claims\.claims\.bankStudent===true/);
 assert.match(join,/auth\.currentUser\.uid==='bank-'/);
 const login=read('js/student-login.js');
 assert.match(login,/get\(ref\(db,'v8\/bankLoginReady'\)\)/);
 assert.match(login,/signInWithCustomToken\(auth,token\)/);
 assert.match(login,/history\.replaceState/);
});

test('bank bridge uses an HTTPS deployed Apps Script /exec endpoint only',()=>{
 const config=read('js/bank-auth-config.js');
 assert.match(config,/export const bankAuthUrl='https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec';/);
 assert.doesNotMatch(config,/PRIVATE KEY|private_key|admin001|admin002/);
});

test('student login permits switching from an existing Google or bank account',()=>{
 const login=read('js/student-login.js');
 assert.match(login,/if\(user\.isAnonymous\)\{/);
 assert.match(login,/bankReady=true;updateButtons\(\)/);
 assert.match(read('js/join.js'),/학급은행 계정/);
});

test('release version, public UI and imported modules advance together',()=>{
 const version=JSON.parse(read('version.json'));
 assert.equal(version.build,639);
 assert.equal(version.version,'6.0.0-alpha.43');
 for(const path of ['login.html','index.html','rooms.html','join.html','js/version.js','js/version-guard.js']){
   assert.match(read(path),/6\.0\.0-alpha\.43/);
 }
 assert.match(read('index.html'),/비회원·학급은행 로그인/);
});

test('successful Apps Script bank login hides all credential inputs and shows the enter button',()=>{
 const login=read('bank-auth-appscript/Login.html');
 assert.match(login,/id="continueLink"[^>]*hidden>퍼플킷 입장하기<\/a>/);
 assert.match(login,/\$\('form'\)\.hidden=true/);
 assert.match(login,/\$\('intro'\)\.hidden=true/);
 assert.match(login,/\$\('helper'\)\.hidden=true/);
 assert.match(login,/\$\('password'\)\.value=''/);
 assert.match(login,/link\.href=url\.toString\(\)/);
 assert.match(login,/link\.hidden=false/);
 assert.match(login,/target="_top"/);
 assert.doesNotMatch(login,/퍼플킷으로 돌아가기/);
});

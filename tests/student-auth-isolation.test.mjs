import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {firebaseAppNameForPath,TEACHER_APP_NAME} from '../js/firebase-auth-scope.js';
import {cleanBankStudentName,saveBankStudentName,getBankStudentName} from '../js/bank-name-prefill.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('teacher uses an isolated auth app while all existing student and guest pages keep default Auth',()=>{
 for(const path of ['/classroom-quiz-lab/rooms.html','/classroom-quiz-lab/sets.html','/classroom-quiz-lab/teacher.html','/classroom-quiz-lab/loadtest.html'])
  assert.equal(firebaseAppNameForPath(path),TEACHER_APP_NAME,path);
 for(const path of ['/classroom-quiz-lab/login.html','/classroom-quiz-lab/join.html','/classroom-quiz-lab/student.html','/classroom-quiz-lab/','/classroom-quiz-lab/index.html'])
  assert.equal(firebaseAppNameForPath(path),'[DEFAULT]',path);
 const firebase=read('js/firebase.js');
 assert.match(firebase,/initializeApp\(firebaseConfig,firebaseAppName\)/);
 assert.match(firebase,/initializeApp\(firebaseConfig\)/);
 assert.match(firebase,/getAuth\(app\)/);
 assert.match(firebase,/getDatabase\(app\)/);
});

test('account sheet labels become clean default names without leaking between UIDs',()=>{
 assert.equal(cleanBankStudentName('54 유태석'),'유태석');
 assert.equal(cleanBankStudentName('01 김미유'),'김미유');
 assert.equal(cleanBankStudentName('최윤설'),'최윤설');
 assert.equal(cleanBankStudentName('  19  홍길동  '),'홍길동');
 assert.equal(cleanBankStudentName(''), '');
 assert.equal(cleanBankStudentName('x.#'),'');
 const data=new Map();
 const store={getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};
 assert.equal(saveBankStudentName(store,'bank-50154','54 유태석'),true);
 assert.equal(getBankStudentName(store,'bank-50154'),'유태석');
 assert.equal(getBankStudentName(store,'bank-50157'),'');
 assert.equal(saveBankStudentName(store,'bank-10154','54 유태석'),false);
 assert.equal(getBankStudentName(store,'bank-50154'),'유태석');
 assert.equal(saveBankStudentName(store,'bank-50101','01 김미유'),true);
 assert.equal(getBankStudentName(store,'bank-50154'),'');
 assert.equal(getBankStudentName(store,'bank-50101'),'김미유');
});

test('bank login sends only name for display and persists after Firebase custom auth',()=>{
 const html=read('bank-auth-appscript/Login.html');
 assert.match(html,/bankName:r\.name\|\|''/);
 assert.match(html,/bankToken:r\.token/);
 const login=read('js/student-login.js');
 assert.match(login,/fragment\.get\('bankName'\)/);
 assert.ok(login.indexOf('await assertBankRules(credential.user);')<login.indexOf('saveBankStudentName(sessionStorage,credential.user.uid,bankName);'));
});

test('prefill does not override reconnection or prevent editable nicknames',()=>{
 const join=read('js/join.js');
 assert.match(join,/const verifiedName=getBankStudentName\(sessionStorage,user\?\.uid\)/);
 assert.match(join,/if\(verifiedName\)\{/);
 assert.match(join,/\$\('join-name'\)\.value=verifiedName/);
 assert.match(join,/원하는 별명으로 수정할 수 있습니다/);
 assert.match(join,/if\(info\?\.code&&info\?\.name&&/);
 assert.ok(join.indexOf('if(info?.code&&info?.name&&') < join.indexOf('const verifiedName=getBankStudentName'));
 assert.match(join,/const requestedName=normalizeName\(inputName\)/);
 assert.match(join,/profileSnap\.exists\(\)\?normalizeName\(profileSnap\.val\(\)\.name\):requestedName/);
});

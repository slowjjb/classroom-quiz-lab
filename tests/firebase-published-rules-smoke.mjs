// Live, no-password probe of the published Firebase Realtime Database rules.
// Creates and deletes one temporary anonymous Firebase Auth account. No student data is read.
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const fb=read('firebase-config.js');
const key=fb.match(/apiKey:\s*["']([^"']+)["']/)?.[1];
const base=fb.match(/databaseURL:\s*["']([^"']+)["']/)?.[1];
const bridge=read('js/bank-auth-config.js').match(/bankAuthUrl='(https:\/\/[^']+)'/)?.[1];
if(!key||!base||!bridge)throw Error('Missing expected Firebase public settings / bank web app URL');
const authBase='https://identitytoolkit.googleapis.com/v1/accounts:';
const signUp=await fetch(authBase+'signUp?key='+encodeURIComponent(key),{
 method:'POST',headers:{'content-type':'application/json'},body:'{}',
 signal:AbortSignal.timeout(20000)
});
if(!signUp.ok)throw Error('Firebase anonymous signup failed: HTTP '+signUp.status);
const auth=await signUp.json();
if(!auth.idToken)throw Error('Anonymous Firebase Auth ID token absent');
let failure=false;
try{
  async function check(label,path,allowed){
    const url=new URL(path+'.json',base+'/');
    url.searchParams.set('auth',auth.idToken);
    const res=await fetch(url,{signal:AbortSignal.timeout(20000)});
    const good=allowed ? res.status===200 : [401,403].includes(res.status);
    console.log(label+': HTTP '+res.status+(good?' OK':' UNEXPECTED')+' (expected '+(allowed?'allow':'deny')+')');
    if(!good)failure=true;
    return res;
  }
  await check('v8 bankLoginReady anonymous permitted','v8/bankLoginReady',true);
  await check('v8 bankStudentCheck anonymous refused','v8/bankStudentCheck',false);
  await check('v7 guestUpgradeCheck remains permitted','v7/guestUpgradeCheck',true);
  // Live RTDB shop v9 smoke checks. Read-only; never touches student wallets,
  // purchase requests or bank ownership records. Tests deployment, not just files.
  const shopEnabled=await check('v9 shop/enabled anonymous permitted','v9/shop/enabled',true);
  if(shopEnabled.status===200){
    const val=await shopEnabled.json();
    // This is a READ-ONLY deployment probe, not a request to turn purchases OFF.
    // Once the teacher enables verified live purchases, true is legitimate.
    const valid=typeof val==='boolean';
    console.log('v9 shop purchase flag is boolean: '+(valid?'OK':'UNEXPECTED')
      +(valid?' (current state '+(val?'ON':'OFF')+')':''));
    if(val===true)console.log('NOTICE: Shop payments are enabled in production; check the bank worker/ledger separately.');
    if(!valid)failure=true;
  }
  const shopCatalog=await check('v9 catalog anonymous permitted','v9/shop/catalog',true);
  if(shopCatalog.status===200){
    const catalog=await shopCatalog.json();
    // Read-only live check: the 5 cars are published independently of
    // the 6/8 paid avatars. Accept valid 28/34/36 and 39/41 stages.
    const baseAvatars=Array.from({length:20},(_,i)=>'a'+String(i+1).padStart(2,'0'));
    const pastel=Array.from({length:7},(_,i)=>'b'+String(i+1).padStart(2,'0'));
    const premium=Array.from({length:8},(_,i)=>'a'+String(i+21).padStart(2,'0'));
    const extra=Array.from({length:10},(_,i)=>'a'+(29+i));
    const publishedExtra=extra.filter(id=>Object.prototype.hasOwnProperty.call(catalog||{},id));
    const premiumCars=Array.from({length:5},(_,i)=>'c'+String(i+31));
    const illustrated=Array.from({length:5},(_,i)=>'b'+String(i+8).padStart(2,'0'));
    const newArt=Array.from({length:9},(_,i)=>'b'+(13+i));
    const publishedNewArt=newArt.filter(id=>Object.prototype.hasOwnProperty.call(catalog||{},id));
    const publishedArt=illustrated.filter(id=>Object.prototype.hasOwnProperty.call(catalog||{},id));
    const publishedPremium=premium.filter(id=>Object.prototype.hasOwnProperty.call(catalog||{},id));
    const publishedCars=premiumCars.filter(id=>Object.prototype.hasOwnProperty.call(catalog||{},id));
    const stageValid=[0,9].includes(publishedNewArt.length)&&publishedNewArt.every(id=>catalog[id]?.price===300&&catalog[id]?.category==='background') && [0,10].includes(publishedExtra.length) && publishedExtra.every(id=>catalog[id]?.price===200&&catalog[id]?.category==='avatar')
      && [0,6,8].includes(publishedPremium.length)
      && publishedPremium.every((id,i)=>id===premium[i])
      && publishedPremium.every(id=>catalog[id]?.price===200&&catalog[id]?.category==='avatar')
      && [0,5].includes(publishedArt.length)
      && publishedArt.every(id=>catalog[id]?.price===300&&catalog[id]?.category==='background')
      && [0,5].includes(publishedCars.length)
      && publishedCars.every((id,i)=>id===premiumCars[i])
      && publishedCars.every(id=>catalog[id]?.price===200&&catalog[id]?.category==='car')
      && (publishedCars.length===0||publishedPremium.length>=6);
    const ok=!!catalog&&stageValid
      &&Object.keys(catalog).length===28+publishedPremium.length+publishedCars.length+publishedArt.length+publishedExtra.length+publishedNewArt.length
      &&baseAvatars.every(id=>catalog[id]?.price===0&&catalog[id]?.category==='avatar')
      &&catalog.b00?.price===0&&catalog.b00?.category==='background'
      &&pastel.every(id=>catalog[id]?.price===100&&catalog[id]?.category==='background');
    console.log('v9 catalog legacy 28 + staged avatars 0/6/8 + staged rides 0/5: '+(ok?'OK':'UNEXPECTED')
      +' (live count '+Object.keys(catalog||{}).length
      +', avatars '+(publishedPremium.length+publishedExtra.length)+', rides '+publishedCars.length+', illustrated '+publishedArt.length+')');
    if(!ok)failure=true;
  }
  await check('v9 private bank balance anonymous refused','v9/shop/balances/bank-50154',false);
  await check('v9 private ownership anonymous refused','v9/shop/owned/bank-50154',false);
  await check('v9 private equipment anonymous refused','v9/shop/equipped/bank-50154',false);
  await check('v9 private purchase requests anonymous refused','v9/shop/requests/bank-50154',false);
  const noAuth=await fetch(base+'/v8/bankLoginReady.json',{signal:AbortSignal.timeout(20000)});
  const protectedAnon=[401,403].includes(noAuth.status);
  console.log('v8 bankLoginReady unauthenticated refused: HTTP '+noAuth.status+(protectedAnon?' OK':' UNEXPECTED'));
  if(!protectedAnon)failure=true;

  const url=new URL(bridge);url.searchParams.set('state','ABCDEFGHIJKLMNOPQRSTUVWX');
  const app=await fetch(url,{redirect:'follow',signal:AbortSignal.timeout(25000)});
  const page=await app.text();
  const contentOK=/학급은행|퍼플킷|login|accounts.google/i.test(page);
  console.log('Deployed Apps Script web app reachability: HTTP '+app.status+' / rendered response '+page.length+' chars / expected login text present: '+contentOK);
  if(app.status!==200||!contentOK)failure=true;
}finally{
  // Remove the temporary anonymous account we just created.
  const res=await fetch(authBase+'delete?key='+encodeURIComponent(key),{
    method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({idToken:auth.idToken}),signal:AbortSignal.timeout(15000)
  });
  console.log('Temporary Firebase anonymous account cleanup: HTTP '+res.status);
}
if(failure)process.exitCode=1;

/**
 * 퍼플킷 학급은행 로그인 전용 Apps Script (별도 프로젝트).
 * 기존 은행 WebApp의 Code.gs, doGet, 캐릭터 코드는 변경하지 않습니다.
 * 중요: 배포 설정은 "나로 실행 / 모든 사용자"로 설정합니다.
 * 서비스 계정 개인 키는 GitHub가 아닌 Apps Script 스크립트 속성에만 보관합니다.
 */
const PURPLEKIT_AUTH={
  SHEET_ID:'1gszwapyeIo4c7D56ZaYqsRJ_6PcbRN2ymQKislD4mS0',
  SHEET_NAME:'계좌',
  RETURN_URL:'https://slowjjb.github.io/classroom-quiz-lab/login.html',
  STUDENT_ID:/^501\d{2}$/,
  MAX_ATTEMPTS:5,
  BLOCK_SECONDS:15*60
};
function doGet(e){
  if(String(e?.parameter?.yearProtocol||'')==='1'){
    const state=_bankSchoolYear_();
    return ContentService.createTextOutput(JSON.stringify({protocol:1,year:state.year,phase:state.phase})).setMimeType(ContentService.MimeType.JSON);
  }
  const tpl=HtmlService.createTemplateFromFile('Login');
  const q=e&&e.parameter||{};
  tpl.state=/^[A-Za-z0-9_-]{16,128}$/.test(String(q.state||''))?String(q.state):'';
  tpl.code=/^\d{6}$/.test(String(q.code||''))?String(q.code):'';
  tpl.returnUrl=PURPLEKIT_AUTH.RETURN_URL;
  return tpl.evaluate().setTitle('퍼플킷 · 학급은행 로그인')
    .addMetaTag('viewport','width=device-width,initial-scale=1');
}
function bankAuthOptions(){
  const state=_bankSchoolYear_();if(state.phase!=='OPEN')return [];
  return _bankStudentRows_().map(a=>({id:a.id,name:a.name}));
}
function bankAuthLogin(accountId,password){
  const id=String(accountId||'').trim();
  const pw=String(password==null?'':password); // trim하지 않음: 시트의 실제 값과 일치해야 함
  if(!PURPLEKIT_AUTH.STUDENT_ID.test(id)||!pw||pw.length>128)
    return {ok:false,message:'학생 계정 또는 비밀번호를 확인해 주세요.'};
  const cache=CacheService.getScriptCache(),key='purplekit:login-attempt:'+id;
  const lock=LockService.getScriptLock();lock.waitLock(10000);
  try{
    const state=_bankSchoolYear_();
    if(state.phase!=='OPEN')return {ok:false,message:'학년도 전환 중입니다. 선생님께 문의해 주세요.'};
    const failures=Number(cache.get(key)||0);
    if(failures>=PURPLEKIT_AUTH.MAX_ATTEMPTS)
      return {ok:false,message:'로그인 시도가 많습니다. 15분 후 다시 시도하거나 선생님께 문의해 주세요.'};
    const account=_bankStudentRows_().find(x=>x.id===id);
    if(!account||account.status!=='ACTIVE'||account.role!=='STUDENT'||account.password!==pw){
      cache.put(key,String(failures+1),PURPLEKIT_AUTH.BLOCK_SECONDS);
      return {ok:false,message:'학생 계정 또는 비밀번호를 확인해 주세요.'};
    }
    const after=_bankSchoolYear_();
    if(after.phase!=='OPEN'||after.year!==state.year||after.epoch!==state.epoch)return {ok:false,message:'학년도가 변경되었습니다. 다시 로그인해 주세요.'};
    cache.remove(key);
    return {ok:true,token:_bankFirebaseCustomToken_(account.id,state),name:account.name};
  }finally{lock.releaseLock();}
}
function _bankStudentRows_(){
  // 로그인할 때마다 시트 재조회: 비밀번호 변경은 다음 로그인부터 즉시 적용.
  // getDisplayValues로 숫자 비밀번호의 셀 표시 형식(앞자리 0 등)을 유지.
  const sh=SpreadsheetApp.openById(PURPLEKIT_AUTH.SHEET_ID).getSheetByName(PURPLEKIT_AUTH.SHEET_NAME);
  if(!sh)throw Error('계좌 시트를 찾을 수 없습니다.');
  const n=sh.getLastRow();if(n<2)return [];
  const values=sh.getRange(1,1,n,8).getDisplayValues();
  const expected=['ID','이름','비밀번호','지출','수입','잔액','상태','권한'];
  if(expected.some((s,i)=>values[0][i]!==s))throw Error('계좌 시트의 열 구성이 변경되었습니다.');
  return values.slice(1).filter(r=>PURPLEKIT_AUTH.STUDENT_ID.test(r[0]))
    .map(r=>({id:String(r[0]),name:String(r[1]),password:String(r[2]),status:String(r[6]).toUpperCase(),role:String(r[7]).toUpperCase()}))
    .filter(x=>x.status==='ACTIVE'&&x.role==='STUDENT');
}
function _bankSchoolYear_(){
  const sh=SpreadsheetApp.openById(PURPLEKIT_AUTH.SHEET_ID).getSheetByName('학년도관리');
  if(!sh)return {year:2026,phase:'OPEN',epoch:'legacy'};
  const [year,phase,epoch]=sh.getRange(2,1,1,3).getValues()[0];
  if(!Number.isInteger(Number(year))||Number(year)<2026||!['OPEN','CLOSED','READY'].includes(phase)||typeof epoch!=='string'||!epoch)throw Error('학년도 설정 확인 필요');
  return {year:Number(year),phase,epoch};
}
function _bankFirebaseCustomToken_(id,state){
  const props=PropertiesService.getScriptProperties();
  const email=props.getProperty('FIREBASE_SERVICE_ACCOUNT_EMAIL');
  const privateKey=props.getProperty('FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY');
  if(!email||!privateKey)throw Error('서버 인증키가 설정되지 않았습니다. 선생님께 문의해 주세요.');
  const now=Math.floor(Date.now()/1000);
  const payload={
    iss:email,sub:email,
    aud:'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit',
    iat:now,exp:now+3600,
    uid:'bank-'+id,
    claims:{bankStudent:true,bankAccountId:id,schoolYear:state.year,schoolEpoch:state.epoch}
  };
  const b64=s=>Utilities.base64EncodeWebSafe(s,Utilities.Charset.UTF_8).replace(/=+$/,'');
  const head=b64(JSON.stringify({alg:'RS256',typ:'JWT'}));
  const body=b64(JSON.stringify(payload));
  const signed=head+'.'+body;
  const sig=Utilities.computeRsaSha256Signature(signed,privateKey.replace(/\\n/g,'\n'));
  return signed+'.'+Utilities.base64EncodeWebSafe(sig).replace(/=+$/,'');
}

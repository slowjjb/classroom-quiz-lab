/**
 * 퍼플킷 상점 결제 워커 (기존 학급은행 금융 Apps Script 프로젝트에만 추가).
 * 기존 학급은행 Code.gs/Index.html은 변경하지 않고 이 파일만 같은 프로젝트에 추가합니다.
 * 최초 설정: 기존 은행 프로젝트에만 이 파일 설치, 보안키 속성 설정,
 *            shopPrepare() [셋업, 결제 OFF] → 규칙 v9 게시 → shopVerifyBackend()
 * 결제 활성화는 shopEnablePayments()를 수동 실행해야만 가능.
 * Firebase 요청은 학생 Firebase Auth UID+보안 규칙으로만 작성됩니다.
 * 서버는 가격/학생/잔액을 직접 확인하며 실제 은행 거래 원장에만 기록합니다.
 */
const PKSHOP={
  SSID:CFG.SSID,TX:'거래내역',ACCOUNT:'계좌',
  OWN:'퍼플킷보유',RECEIPTS:'퍼플킷구매기록',
  MERCHANT:'SHOP',SERVER_ORIGIN:'https://slowjjb.github.io',
  DB:'https://classroom-quiz-lab-default-rtdb.asia-southeast1.firebasedatabase.app',
  MAX_BATCH:20,MAX_PRICE:5000,
  ITEMS:[
    ['a01','우주 탐험가',0],['a02','별빛 마법사',0],['a03','스케이트 소년',0],
    ['a04','푸른 기사',0],['a05','그림 화가',0],['a06','숲 탐험가',0],
    ['a07','작은 과학자',0],['a08','그림자 닌자',0],['a09','별여우',0],
    ['a10','냥이 탐정',0],['a11','달토끼',0],['a12','판다 대장',0],
    ['a13','눈꽃 펭귄',0],['a14','아기 드래곤',0],['a15','호랑이 용사',0],
    ['a16','수중 친구',0],['a17','미니 로봇',0],['a18','왕관 슬라임',0],
    ['a19','우주 외계인',0],['a20','버섯 요정',0],
    // Premium Joseon collection. Legacy a01-a20 free grant stays unchanged.
    ['a21','포졸',200],['a22','수문장',200],['a23','양반',200],
    ['a24','왕',200],['a25','중전',200],['a26','궁녀',200],
    ['a27','조선 궁수',200],['a28','조선 장수',200],
    ['a29','남자 아이돌',200],
    ['a30','여자 아이돌',200],
    ['a31','떡볶이 장군',200],
    ['a32','컵라면 마법사',200],
    ['a33','오답 마왕',200],
    ['a34','일본 장수',200],
    ['a35','일본 병사',200],
    ['a36','명나라 장군',200],
    ['a37','명나라 병사',200],
    ['a38','영국 근위병',200],
    // Original background is free; seven NEW flat pastel backgrounds cost 100.
    // All money processing stays disabled until backend and Firebase authorization are released.
    ['b00','기본 배경',0],['b01','파스텔 민트',100],['b02','파스텔 하늘',100],
    ['b03','파스텔 복숭아',100],['b04','파스텔 라벤더',100],
    ['b05','파스텔 버터',100],['b06','파스텔 로즈',100],['b07','파스텔 세이지',100],
    ['b08','수원화성 성벽',300],['b09','경복궁 궁궐',300],
    ['b10','초가집 마을',300],['b11','조선 바닷가',300],['b12','조선 전쟁터',300],
    ['b13','전장',300],
    ['b14','일본 성',300],
    ['b15','명나라 성',300],
    ['b16','해전 준비 항구',300],
    ['b17','아이돌 연습실',300],
    ['b18','아이돌 공연장',300],
    ['b19','편의점',300],
    ['b20','포장마차',300],
    ['b21','시험장',300],
    ['c31','판옥선',200],['c32','거북선',200],['c33','60년대 탱크',200],
    ['c34','최신 탱크',200],['c35','미래 탱크',200]
  ]
};
function shopCatalog_(){
  const result={};
  PKSHOP.ITEMS.forEach(([id,name,price])=>result[id]={id,name,category:id.startsWith('b')?'background':id.startsWith('c')?'car':'avatar',price});
  return result;
}
function shopEnsureInitialCatalog_(){
  const existing=shopDb_('v9/shop/catalog','get')||{},base=shopCatalog_(),additions={};
  for(const [id,item] of Object.entries(base)){
    if(existing[id]&&(existing[id].id!==id||existing[id].name!==item.name||existing[id].category!==item.category||existing[id].price!==item.price))throw Error('기존 상품 불일치: '+id);
    if(!existing[id])additions[id]=item;
  }
  if(Object.keys(additions).length)shopDb_('v9/shop/catalog','patch',additions);
}
function shopSS_(){
  const ss=SpreadsheetApp.openById(PKSHOP.SSID);
  if(ss.getId()!==PKSHOP.SSID)throw Error('학급은행 원본 연결을 확인할 수 없습니다.');
  return ss;
}
function shopSheet_(name,headers,create){
  const ss=shopSS_();let sh=ss.getSheetByName(name);
  if(!sh&&create){sh=ss.insertSheet(name);sh.getRange(1,1,1,headers.length).setValues([headers]);}
  if(!sh)throw Error(name+' 시트가 없습니다. shopPrepare를 먼저 실행하세요.');
  const row=sh.getRange(1,1,1,headers.length).getDisplayValues()[0];
  if(row.join('|')!==headers.join('|'))throw Error(name+' 시트의 열 구성을 확인해 주세요.');
  return sh;
}
function shopOwnSheet_(create){
  return shopSheet_(PKSHOP.OWN,['studentId','itemId','acquiredAt','txId'],create);
}
function shopReceiptSheet_(create){
  return shopSheet_(PKSHOP.RECEIPTS,['requestKey','studentId','itemId','price','txId','createdAt'],create);
}
function shopRows_(sh,cols){
  return sh.getLastRow()>1?sh.getRange(2,1,sh.getLastRow()-1,cols).getValues():[];
}
function shopAccount_(id){
  const sh=shopSheet_(PKSHOP.ACCOUNT,['ID','이름','비밀번호','지출','수입','잔액','상태','권한'],false);
  const values=shopRows_(sh,8);
  const row=values.find(r=>String(r[0]).trim()===String(id));
  if(!row)return null;
  // Never return or log password from the source '계좌' sheet.
  return {id:String(row[0]).trim(),name:String(row[1]),balance:Number(row[5]),status:String(row[6]).toUpperCase(),role:String(row[7]).toUpperCase()};
}
function shopTxSheet_(){
  return shopSheet_(PKSHOP.TX,['기록시간','흐름','거래목적','금액','참조거래ID','출금ID','출금명','입금ID','입금명','직업','메모'],false);
}
function shopB64_(value){
  return Utilities.base64EncodeWebSafe(value,Utilities.Charset.UTF_8).replace(/=+$/,'');
}
function shopOAuth_(){
  const cache=CacheService.getScriptCache(),cached=cache.get('pkshop-firebase-oauth-v1');
  if(cached)return cached;
  const p=PropertiesService.getScriptProperties(),email=p.getProperty('FIREBASE_SERVICE_ACCOUNT_EMAIL');
  const key=String(p.getProperty('FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY')||'').replace(/\\n/g,'\n');
  if(!email||!key)throw Error('Firebase 서비스 계정 스크립트 속성이 없습니다.');
  const now=Math.floor(Date.now()/1000);
  const header=shopB64_(JSON.stringify({alg:'RS256',typ:'JWT'}));
  const payload=shopB64_(JSON.stringify({
    iss:email,scope:'https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email',
    aud:'https://oauth2.googleapis.com/token',iat:now,exp:now+3600
  }));
  const value=header+'.'+payload;
  const jwt=value+'.'+Utilities.base64EncodeWebSafe(Utilities.computeRsaSha256Signature(value,key)).replace(/=+$/,'');
  const res=UrlFetchApp.fetch('https://oauth2.googleapis.com/token',{
    method:'post',payload:{grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:jwt},muteHttpExceptions:true
  });
  if(res.getResponseCode()!==200)throw Error('Firebase 서버 인증 권한 확인에 실패했습니다 (HTTP '+res.getResponseCode()+')');
  const parsed=JSON.parse(res.getContentText()),token=parsed.access_token;
  if(!token)throw Error('Firebase 서버 액세스 토큰을 발급받지 못했습니다.');
  cache.put('pkshop-firebase-oauth-v1',token,Math.max(120,Math.min(3000,(Number(parsed.expires_in)||3600)-120)));
  return token;
}
function shopDb_(path,method,value){
  if(!/^[A-Za-z0-9_\/-]+$/.test(path))throw Error('서버 데이터 경로가 올바르지 않습니다.');
  const url=PKSHOP.DB+'/'+path+'.json';
  const options={method:method||'get',headers:{Authorization:'Bearer '+shopOAuth_()},muteHttpExceptions:true};
  if(method==='put'||method==='patch'){
    options.contentType='application/json';options.payload=JSON.stringify(value);
  }
  const res=UrlFetchApp.fetch(url,options),status=res.getResponseCode();
  if(status<200||status>=300)throw Error('Firebase 동기화 실패 ('+status+', '+path+')');
  return JSON.parse(res.getContentText()||'null');
}
function shopCell_(v){
  return {userEnteredValue:typeof v==='number'?{numberValue:v}:{stringValue:String(v==null?'':v)}};
}
function shopAppend_(sheet,headers,obj){
  return {appendCells:{sheetId:sheet.getSheetId(),fields:'userEnteredValue',
    rows:[{values:headers.map(h=>shopCell_(obj[h]))}]}};
}
function shopGrantStarter_(uid,account,owned,ownSheet){
  if(owned.some(r=>String(r[0])===account.id&&String(r[1])==='a01'))return false;
  ownSheet.appendRow([account.id,'a01',Utilities.formatDate(new Date(),'Asia/Seoul','yyyy-MM-dd HH:mm:ss'),'PKSTART']);
  return true;
}
/**
 * Backward-compatible entitlement grant for the 20 avatars that were already free
 * before the store was introduced. No banking ledger, receipt, or balance writes.
 * Re-running only appends missing (studentId,itemId) pairs.
 */
function shopGrantAllExisting_(){
  const ownerSh=shopOwnSheet_(false);
  const accountSh=shopSheet_(PKSHOP.ACCOUNT,['ID','이름','비밀번호','지출','수입','잔액','상태','권한'],false);
  const accounts=shopRows_(accountSh,8);
  const prior=new Set(shopRows_(ownerSh,4).map(r=>String(r[0]).trim()+'|'+String(r[1]).trim()));
  const now=Utilities.formatDate(new Date(),'Asia/Seoul','yyyy-MM-dd HH:mm:ss');
  const added=[];
  let students=0;
  for(const r of accounts){
    const id=String(r[0]).trim();
    if(!/^501\d{2}$/.test(id)||String(r[6]).toUpperCase()!=='ACTIVE'||String(r[7]).toUpperCase()!=='STUDENT')continue;
    students++;
    for(const [itemId,,price] of PKSHOP.ITEMS){
      // Grant ONLY the 20 legacy avatars; never auto-grant paid background stock.
      if(!/^a(0[1-9]|1[0-9]|20)$/.test(itemId)||price!==0)continue;
      const key=id+'|'+itemId;
      if(prior.has(key))continue;
      prior.add(key);
      added.push([id,itemId,now,'PKLEGACY-FREE']);
    }
  }
  if(added.length)ownerSh.getRange(ownerSh.getLastRow()+1,1,added.length,4).setValues(added);
  return {students,newOwnershipRows:added.length,avatarsPerStudent:PKSHOP.ITEMS.filter(([itemId,,price])=>/^a(0[1-9]|1[0-9]|20)$/.test(itemId)&&price===0).length};
}
/**
 * Run manually in the ORIGINAL bank finance Apps Script project, after updating
 * PurplekitSettlement.gs. Safe to retry. Never enables purchases or charges money.
 */
function shopGrantExistingAvatars(){
  const lock=LockService.getScriptLock();lock.waitLock(20000);
  try{
    if(PropertiesService.getScriptProperties().getProperty('PKSHOP_PAYMENTS_ENABLED')==='true'
       ||shopDb_('v9/shop/enabled','get')!==false)
      throw Error('무료 기본 캐릭터 지급 전 상점 결제를 비활성화해야 합니다.');
    shopTxSheet_();shopReceiptSheet_(false);
    const result=shopGrantAllExisting_();
    shopEnsureInitialCatalog_();
    shopSyncOwned_();
    return result;
  }finally{lock.releaseLock();}
}

/** One-time safe initialization: no currency is charged and purchases remain disabled. */
function shopPrepare(){
  const lock=LockService.getScriptLock();lock.waitLock(20000);
  try{
    shopTxSheet_();shopOwnSheet_(true);shopReceiptSheet_(true);
    const sh=shopOwnSheet_(false);
    let owned=shopRows_(sh,4);
    const accounts=shopRows_(shopSheet_(PKSHOP.ACCOUNT,['ID','이름','비밀번호','지출','수입','잔액','상태','권한'],false),8);
    for(const r of accounts){
      const a={id:String(r[0]),name:String(r[1]),balance:Number(r[5]),status:String(r[6]).toUpperCase(),role:String(r[7]).toUpperCase()};
      if(!/^501\d{2}$/.test(a.id)||a.role!=='STUDENT'||a.status!=='ACTIVE')continue;
      if(shopGrantStarter_('bank-'+a.id,a,owned,sh))owned.push([a.id,'a01',new Date(),'PKSTART']);
    }
    shopGrantAllExisting_();
    shopEnsureInitialCatalog_();
    shopDb_('v9/shop/enabled','put',false); // fail-closed: no purchases yet
    shopSyncBalances_();
    shopSyncOwned_();
    return '상점 저장소 준비 완료. 실결제는 비활성화된 상태입니다.';
  }finally{lock.releaseLock();}
}
/**
 * Manual onboarding/refresh for a NEW bank student account.
 * Run only while real purchases are disabled. Adds any missing existing 20
 * free avatars (idempotently), then mirrors owned items and bank balances.
 * Does NOT make a shop purchase, append an accounting transaction/receipt,
 * alter any source bank balances or activate the payment worker.
 */
function shopSyncNewBankStudents(){
  const lock=LockService.getScriptLock();lock.waitLock(20000);
  try{
    if(PropertiesService.getScriptProperties().getProperty('PKSHOP_PAYMENTS_ENABLED')==='true' ||
       shopDb_('v9/shop/enabled','get')!==false)
      throw Error('학생 계좌 최초 동기화는 구매가 OFF인 상태에서만 실행하세요.');
    const starter=shopGrantAllExisting_();
    shopSyncOwned_();
    const balancesSynced=shopSyncBalances_();
    return {activeStudentAccounts:balancesSynced,freeAvatarGrants:starter.newOwnershipRows,
      freeAvatarsPerStudent:starter.avatarsPerStudent,paymentsEnabled:false};
  }finally{lock.releaseLock();}
}

function shopSyncBalances_(){
  const accounts=shopRows_(shopSheet_(PKSHOP.ACCOUNT,['ID','이름','비밀번호','지출','수입','잔액','상태','권한'],false),8);
  const result={};const now=Date.now();
  for(const r of accounts)if(/^501\d{2}$/.test(String(r[0]))&&String(r[7]).toUpperCase()==='STUDENT'&&String(r[6]).toUpperCase()==='ACTIVE'){
    result['bank-'+r[0]]={balance:Number(r[5])||0,updatedAt:now};
  }
  shopDb_('v9/shop/balances','patch',result);
  return Object.keys(result).length;
}
function shopSyncOwned_(){
  const rows=shopRows_(shopOwnSheet_(false),4);const owned={};
  const published=shopDb_('v9/shop/catalog','get')||{};
  for(const r of rows){
    const uid='bank-'+String(r[0]),id=String(r[1]);
    if(!/^bank-501\d{2}$/.test(uid)||!published[id])continue;
    if(!owned[uid])owned[uid]={};owned[uid][id]=true;
  }
  shopDb_('v9/shop/owned','patch',owned);
}
function shopApprove_(uid,reqId,itemId,price,txId,studentId){
  shopDb_('v9/shop/owned/'+uid+'/'+itemId,'put',true);
  const fresh=shopAccount_(studentId);
  shopDb_('v9/shop/balances/'+uid,'put',{balance:fresh.balance,updatedAt:Date.now()});
  shopDb_('v9/shop/requests/'+uid+'/'+reqId,'patch',{status:'completed',itemId,price,txId,processedAt:Date.now()});
}
function shopReject_(uid,reqId,reason){
  shopDb_('v9/shop/requests/'+uid+'/'+reqId,'patch',{status:'rejected',reason:String(reason).slice(0,90),processedAt:Date.now()});
}
function shopPurchase_(uid,reqId,itemId,remainingByStudent){
  const studentId=uid.slice(5);
  if(!/^[abc][0-9]{2}$/.test(itemId)){shopReject_(uid,reqId,'판매하지 않는 상품입니다.');return;}
  const item=shopDb_('v9/shop/catalog/'+itemId,'get');
  const category={a:'avatar',b:'background',c:'car'}[itemId[0]],n=Number(itemId.slice(1));
  const free=(category==='avatar'&&n<=20)||(category==='background'&&n===0)||(category==='car'&&n<=30);
  if(free||!item||item.id!==itemId||item.category!==category||!Number.isSafeInteger(item.price)||item.price<=0||item.price>PKSHOP.MAX_PRICE){shopReject_(uid,reqId,'판매하지 않는 상품입니다.');return;}
  const student=shopAccount_(studentId),store=shopAccount_(PKSHOP.MERCHANT);
  if(!student||student.status!=='ACTIVE'||student.role!=='STUDENT'||!store||store.status!=='ACTIVE'||store.role!=='MASTER'){
    shopReject_(uid,reqId,'활성 학생 계정 또는 상점 계정이 아닙니다.');return;
  }
  const key=uid+':'+reqId,receiptSh=shopReceiptSheet_(false);
  const receipt=shopRows_(receiptSh,6).find(r=>String(r[0])===key);
  if(receipt){
    if(String(receipt[1])!==studentId||String(receipt[2])!==itemId)throw Error('중복 구매 요청 정보가 다릅니다.');
    shopApprove_(uid,reqId,itemId,Number(receipt[3]),String(receipt[4]),studentId);return;
  }
  const ownerSh=shopOwnSheet_(false),owned=shopRows_(ownerSh,4).some(r=>String(r[0])===studentId&&String(r[1])===itemId);
  if(owned){shopReject_(uid,reqId,'이미 보유하고 있는 상품입니다.');return;}
  // Guard multiple purchases in one trigger run even if formula recalculation lags.
  const observed=remainingByStudent&&Object.prototype.hasOwnProperty.call(remainingByStudent,studentId)
    ? Math.min(student.balance,remainingByStudent[studentId]):student.balance;
  if(!Number.isSafeInteger(observed)||observed<item.price){
    shopReject_(uid,reqId,'학급은행 잔액이 부족합니다.');return;
  }
  const ts=Utilities.formatDate(new Date(),'Asia/Seoul','yyyy-MM-dd HH:mm:ss');
  const txId='PKSHOP-'+reqId;
  const txSh=shopTxSheet_(),txHeaders=['기록시간','흐름','거래목적','금액','참조거래ID','출금ID','출금명','입금ID','입금명','직업','메모'];
  const tx={기록시간:ts,흐름:student.name+' → '+store.name,거래목적:item.category==='background'?'퍼플킷배경구매':item.category==='car'?'퍼플킷탈것구매':'퍼플킷캐릭터구매',금액:item.price,참조거래ID:txId,
    출금ID:studentId,출금명:student.name,입금ID:PKSHOP.MERCHANT,입금명:store.name,직업:'',메모:itemId+' '+item.name};
  const requests=[
    shopAppend_(txSh,txHeaders,tx),
    shopAppend_(ownerSh,['studentId','itemId','acquiredAt','txId'],{studentId,itemId,acquiredAt:ts,txId}),
    shopAppend_(receiptSh,['requestKey','studentId','itemId','price','txId','createdAt'],{
      requestKey:key,studentId,itemId,price:item.price,txId,createdAt:ts
    })
  ];
  if(typeof Sheets==='undefined')throw Error('고급 Google Sheets API 서비스를 추가해야 결제가 가능합니다.');
  // One Google Sheets batch write: receipt, purchase ownership and bank debit
  // commit together. Request key prevents double charge during retries.
  SpreadsheetApp.flush();
  Sheets.Spreadsheets.batchUpdate({requests},PKSHOP.SSID);
  if(remainingByStudent)remainingByStudent[studentId]=observed-item.price;
  SpreadsheetApp.flush();
  shopApprove_(uid,reqId,itemId,item.price,txId,studentId);
}
/**
 * One-time catalog staging: publishes the background item list only while
 * payments are OFF. Never creates transactions, alters balances or starts a trigger.
 * Run this manually after updating ONLY PurplekitSettlement.gs in the bank app.
 */
function shopStageBackgroundCatalog_(){
  const lock=LockService.getScriptLock();lock.waitLock(20000);
  try{
    if(PropertiesService.getScriptProperties().getProperty('PKSHOP_PAYMENTS_ENABLED')==='true' ||
       shopDb_('v9/shop/enabled','get')!==false)
      throw Error('구매가 비활성화된 상태에서만 상품 목록을 준비할 수 있습니다.');
    const catalog=shopCatalog_();
    for(let n=1;n<=7;n++){
      const item=catalog['b'+String(n).padStart(2,'0')];
      if(!item||item.price!==100||item.category!=='background')
        throw Error('단색 배경 7종의 서버 가격을 확인해 주세요.');
    }
    shopDb_('v9/shop/catalog','put',catalog);
    return {backgrounds:7,price:100,paymentsEnabled:false};
  }finally{lock.releaseLock();}
}

/**
 * Publish ONLY six 200-unit premium avatars to the trusted Firebase catalog.
 * Unlike initial setup, this can run while the existing 100-unit background shop
 * remains ON. It never starts/stops payments, writes ownership, or debits accounts.
 * Must be run only after the corresponding v9 Firebase rules are published.
 */
function shopPublishJoseonAvatars_(){
  const lock=LockService.getScriptLock();lock.waitLock(20000);
  try{
    shopTxSheet_();shopOwnSheet_(false);shopReceiptSheet_(false);
    const store=shopAccount_(PKSHOP.MERCHANT);
    if(!store||store.status!=='ACTIVE'||store.role!=='MASTER')
      throw Error('활성 SHOP 계좌를 먼저 확인해 주세요.');
    const existing=shopDb_('v9/shop/catalog','get')||{};
    const desired=Object.fromEntries(Object.entries(shopCatalog_()).filter(([id])=>!/^a2[78]$/.test(id)&&!/^a(29|3[0-8])$/.test(id)&&!/^c3[1-5]$/.test(id)&&!/^b(0[8-9]|1[0-9]|2[01])$/.test(id)));
    // Require all current free avatars and background products to remain
    // identical before publishing the expanded catalog.
    for(const id of Object.keys(existing)){
      if(!desired[id]||existing[id].id!==desired[id].id||
         existing[id].name!==desired[id].name||
         existing[id].category!==desired[id].category||
         existing[id].price!==desired[id].price)
        throw Error('기존 상품 '+id+' 정보가 달라 게시를 중단했습니다.');
    }
    for(const id of Object.keys(desired).filter(k=>!/^a2[1-6]$/.test(k))){
      if(!existing[id])throw Error('기존 상품 '+id+'이 없어 게시를 중단했습니다.');
    }
    for(let n=21;n<=26;n++){
      const id='a'+n;
      if(desired[id]?.price!==200||desired[id]?.category!=='avatar')
        throw Error('조선 캐릭터 6종 가격 확인이 실패했습니다.');
    }
    shopDb_('v9/shop/catalog','put',desired);
    return {newAvatars:6,price:200,totalCatalogItems:Object.keys(desired).length,
      paymentsStateUnchanged:true};
  }finally{lock.releaseLock();}
}

/**
 * Add the two NEW 200-unit avatars without altering any existing catalog,
 * real payments flag, bank balances, ownership, or finance transaction sheets.
 * Run after the Build 637 Firebase rules have been published and this script
 * is installed in the ORIGINAL school bank Apps Script project.
 */
function shopPublishArcherGeneralAvatars_(){
  const lock=LockService.getScriptLock();lock.waitLock(20000);
  try{
    shopTxSheet_();shopOwnSheet_(false);shopReceiptSheet_(false);
    const shop=shopAccount_(PKSHOP.MERCHANT);
    if(!shop||shop.status!=='ACTIVE'||shop.role!=='MASTER')
      throw Error('활성 SHOP 계좌가 아닙니다.');
    const catalog=shopDb_('v9/shop/catalog','get')||{};
    const full=shopCatalog_();
    const expected=Object.fromEntries(Object.entries(full).filter(([id])=>!/^a(29|3[0-8])$/.test(id)&&!/^c3[1-5]$/.test(id)&&!/^b(0[8-9]|1[0-9]|2[01])$/.test(id)));
    // This publisher is additive only; reject unexpected or altered stock.
    for(const id of Object.keys(expected).filter(k=>!/^a2[78]$/.test(k))){
      const old=catalog[id],item=expected[id];
      if(!old||old.id!==item.id||old.name!==item.name||
         old.price!==item.price||old.category!==item.category)
        throw Error('기존 상품 '+id+' 정보가 달라 추가를 중단했습니다.');
    }
    for(const id of Object.keys(catalog)){
      const old=catalog[id],item=full[id];
      if(!item||old.id!==item.id||old.name!==item.name||
         old.price!==item.price||old.category!==item.category)
        throw Error('기존 상품 '+id+' 수정 위험이 있어 중단했습니다.');
    }
    const additions={};
    for(const id of ['a27','a28']){
      if(expected[id]?.price!==200||expected[id].category!=='avatar')
        throw Error('신규 캐릭터의 서버 가격을 확인할 수 없습니다.');
      if(!catalog[id])additions[id]=expected[id];
    }
    if(Object.keys(additions).length)shopDb_('v9/shop/catalog','patch',additions);
    return {added:Object.keys(additions),totalCatalogItems:Object.keys(catalog).length+Object.keys(additions).length,
      price:200,paymentsStateUnchanged:true,existingStockPreserved:true};
  }finally{lock.releaseLock();}
}

/**
 * Add five approved 200-unit premium rides without modifying existing stock,
 * any bank balance, financial record, purchase entitlement or payment trigger.
 * Works whether the two a27/a28 premium avatars have been published or not.
 * After installing the full Build639 bank file, run once manually.
 */
function shopPublishPremiumRides_(){
  const lock=LockService.getScriptLock();lock.waitLock(20000);
  try{
    shopTxSheet_();shopOwnSheet_(false);shopReceiptSheet_(false);
    const merchant=shopAccount_(PKSHOP.MERCHANT);
    if(!merchant||merchant.status!=='ACTIVE'||merchant.role!=='MASTER')
      throw Error('활성 SHOP 계좌를 확인할 수 없습니다.');
    const catalog=shopDb_('v9/shop/catalog','get')||{};
    const expected=shopCatalog_();
    const optional=['a27','a28'];
    if(optional.filter(id=>!!catalog[id]).length===1)
      throw Error('기존 조선 궁수/장수 상품 등록이 불완전합니다.');
    // The old 34 catalog items must be complete and unchanged.
    for(const [id,item] of Object.entries(expected)){
      if(/^a(29|3[0-8])$/.test(id)||/^c3[1-5]$/.test(id)||/^b(0[8-9]|1[0-9]|2[01])$/.test(id)||optional.includes(id))continue;
      const old=catalog[id];
      if(!old||old.id!==item.id||old.name!==item.name||
         old.category!==item.category||old.price!==item.price)
        throw Error('기존 상품 '+id+' 검증 오류로 등록을 중단했습니다.');
    }
    // Reject unexpected items and never silently overwrite existing pricing.
    for(const [id,old] of Object.entries(catalog)){
      const item=expected[id];
      if(!item||old.id!==item.id||old.name!==item.name||
         old.category!==item.category||old.price!==item.price)
        throw Error('기존 상품 '+id+'의 가격/종류가 다릅니다.');
    }
    const additions={};
    for(const id of ['c31','c32','c33','c34','c35']){
      const item=expected[id];
      if(!item||item.category!=='car'||item.price!==200)
        throw Error('신규 탈것 200원 가격 검증에 실패했습니다.');
      if(!catalog[id])additions[id]=item;
    }
    if(Object.keys(additions).length)shopDb_('v9/shop/catalog','patch',additions);
    return {newRides:Object.keys(additions),totalCatalogItems:
      Object.keys(catalog).length+Object.keys(additions).length,
      price:200,paymentsStateUnchanged:true,existingStockPreserved:true};
  }finally{lock.releaseLock();}
}

/**
 * Publish five approved 300-unit illustrated backgrounds safely while the
 * existing store is ON or OFF. Never grants ownership, debits money or resets
 * the catalog. Must run in the original bank Apps Script project.
 */
function shopPublishIllustratedBackgrounds_(){
  const lock=LockService.getScriptLock();lock.waitLock(20000);
  try{
    shopTxSheet_();shopOwnSheet_(false);shopReceiptSheet_(false);
    const merchant=shopAccount_(PKSHOP.MERCHANT);
    if(!merchant||merchant.status!=='ACTIVE'||merchant.role!=='MASTER')
      throw Error('활성 SHOP 계좌를 확인할 수 없습니다.');
    const catalog=shopDb_('v9/shop/catalog','get')||{};
    const expected=shopCatalog_();
    const newIds=['b08','b09','b10','b11','b12'];
    // All original 20 avatars + original 8 backgrounds must still exist.
    for(const [id,item] of Object.entries(expected)){
      if(!/^a(0[1-9]|1[0-9]|20)$/.test(id)&&!/^b0[0-7]$/.test(id))continue;
      const old=catalog[id];
      if(!old||old.id!==item.id||old.name!==item.name||
         old.category!==item.category||old.price!==item.price)
        throw Error('기존 상품 '+id+' 불일치로 배경 등록을 중단했습니다.');
    }
    // Validate every existing record before adding anything; never overwrite.
    for(const [id,old] of Object.entries(catalog)){
      const item=expected[id];
      if(!item||old.id!==item.id||old.name!==item.name||
         old.category!==item.category||old.price!==item.price)
        throw Error('기존 상품 '+id+'의 가격 또는 분류가 다릅니다.');
    }
    const additions={};
    for(const id of newIds){
      const item=expected[id];
      if(!item||item.category!=='background'||item.price!==300)
        throw Error('신규 그림 배경 300원 가격 확인 실패');
      if(!catalog[id])additions[id]=item;
    }
    const originalCount=Object.keys(catalog).length;
    if(Object.keys(additions).length)shopDb_('v9/shop/catalog','patch',additions);
    return {newBackgrounds:Object.keys(additions),
      totalCatalogItems:originalCount+Object.keys(additions).length,
      price:300,paymentsStateUnchanged:true,existingStockPreserved:true};
  }finally{lock.releaseLock();}
}

function shopPublishNewAvatars_(){
  const lock=LockService.getScriptLock();lock.waitLock(20000);
  try{
    shopTxSheet_();shopOwnSheet_(false);shopReceiptSheet_(false);
    const merchant=shopAccount_(PKSHOP.MERCHANT);
    if(!merchant||merchant.status!=='ACTIVE'||merchant.role!=='MASTER')
      throw Error('활성 SHOP 계좌를 확인할 수 없습니다.');
    const catalog=shopDb_('v9/shop/catalog','get')||{};
    const expected=shopCatalog_();
    const newIds=["a29","a30","a31","a32","a33","a34","a35","a36","a37","a38"];
    // All original 20 avatars + original 8 backgrounds must still exist.
    for(const [id,item] of Object.entries(expected)){
      if(!/^a(0[1-9]|1[0-9]|20)$/.test(id)&&!/^b0[0-7]$/.test(id))continue;
      const old=catalog[id];
      if(!old||old.id!==item.id||old.name!==item.name||
         old.category!==item.category||old.price!==item.price)
        throw Error('기존 상품 '+id+' 불일치로 캐릭터 등록을 중단했습니다.');
    }
    // Validate every existing record before adding anything; never overwrite.
    for(const [id,old] of Object.entries(catalog)){
      const item=expected[id];
      if(!item||old.id!==item.id||old.name!==item.name||
         old.category!==item.category||old.price!==item.price)
        throw Error('기존 상품 '+id+'의 가격 또는 분류가 다릅니다.');
    }
    const additions={};
    for(const id of newIds){
      const item=expected[id];
      if(!item||item.category!=='avatar'||item.price!==200)
        throw Error('신규 캐릭터 200원 가격 확인 실패');
      if(!catalog[id])additions[id]=item;
    }
    const originalCount=Object.keys(catalog).length;
    if(Object.keys(additions).length)shopDb_('v9/shop/catalog','patch',additions);
    return {newAvatars:Object.keys(additions),
      totalCatalogItems:originalCount+Object.keys(additions).length,
      price:200,paymentsStateUnchanged:true,existingStockPreserved:true};
  }finally{lock.releaseLock();}
}

function shopPublishNewBackgrounds_(){
  const lock=LockService.getScriptLock();lock.waitLock(20000);
  try{
    shopTxSheet_();shopOwnSheet_(false);shopReceiptSheet_(false);
    const merchant=shopAccount_(PKSHOP.MERCHANT);
    if(!merchant||merchant.status!=='ACTIVE'||merchant.role!=='MASTER')
      throw Error('활성 SHOP 계좌를 확인할 수 없습니다.');
    const catalog=shopDb_('v9/shop/catalog','get')||{};
    const expected=shopCatalog_();
    const newIds=["b13","b14","b15","b16","b17","b18","b19","b20","b21"];
    // All original 20 avatars + original 8 backgrounds must still exist.
    for(const [id,item] of Object.entries(expected)){
      if(!/^a(0[1-9]|1[0-9]|20)$/.test(id)&&!/^b0[0-7]$/.test(id))continue;
      const old=catalog[id];
      if(!old||old.id!==item.id||old.name!==item.name||
         old.category!==item.category||old.price!==item.price)
        throw Error('기존 상품 '+id+' 불일치로 배경 등록을 중단했습니다.');
    }
    // Validate every existing record before adding anything; never overwrite.
    for(const [id,old] of Object.entries(catalog)){
      const item=expected[id];
      if(!item||old.id!==item.id||old.name!==item.name||
         old.category!==item.category||old.price!==item.price)
        throw Error('기존 상품 '+id+'의 가격 또는 분류가 다릅니다.');
    }
    const additions={};
    for(const id of newIds){
      const item=expected[id];
      if(!item||item.category!=='background'||item.price!==300)
        throw Error('신규 그림 배경 300원 가격 확인 실패');
      if(!catalog[id])additions[id]=item;
    }
    const originalCount=Object.keys(catalog).length;
    if(Object.keys(additions).length)shopDb_('v9/shop/catalog','patch',additions);
    return {newBackgrounds:Object.keys(additions),
      totalCatalogItems:originalCount+Object.keys(additions).length,
      price:300,paymentsStateUnchanged:true,existingStockPreserved:true};
  }finally{lock.releaseLock();}
}


/** Only this fixed repository URL is trusted. Never fetch a student-supplied URL. */
function shopLoadOfficialCatalog_(){
  const url='https://raw.githubusercontent.com/slowjjb/classroom-quiz-lab/main/catalog.json';
  const res=UrlFetchApp.fetch(url,{followRedirects:false,muteHttpExceptions:true,validateHttpsCertificates:true});
  if(res.getResponseCode()!==200)throw Error('공식 상품 목록을 읽지 못했습니다.');
  const body=res.getContentText();
  if(body.length>200000)throw Error('상품 목록 용량 초과');
  const doc=JSON.parse(body);
  if(doc.schemaVersion!==1||!Array.isArray(doc.items)||doc.items.length>297)throw Error('상품 목록 형식 오류');
  const seen=new Set(),result={};
  for(const item of doc.items){
    if(!item||typeof item.id!=='string'||!(/^[abc][0-9]{2}$/.test(item.id))||seen.has(item.id))throw Error('상품 ID 오류 또는 중복');
    const id=item.id,n=Number(id.slice(1)),category={a:'avatar',b:'background',c:'car'}[id[0]];
    const free=(category==='avatar'&&n>=1&&n<=20)||(category==='background'&&n===0)||(category==='car'&&n>=1&&n<=30);
    if(item.category!==category||((category==='avatar'||category==='car')&&n===0)||typeof item.name!=='string'||!item.name.trim()||item.name.length>80||item.starter!==free||!Number.isSafeInteger(item.price)||item.price<0||item.price>PKSHOP.MAX_PRICE||(free?item.price!==0:item.price===0))throw Error('상품 정보 오류: '+id);
    if(category==='car'&&item.sprite!==n)throw Error('탈것 번호 오류: '+id);
    seen.add(id);
    if(category==='car'&&free)continue; // Legacy free cars are not bank inventory.
    result[id]={id,name:item.name,category,price:item.price};
  }
  for(const [id,old] of Object.entries(shopCatalog_())){
    const item=result[id];
    if(!item||item.name!==old.name||item.category!==old.category||item.price!==old.price)throw Error('기존 상품 기준 불일치: '+id);
  }
  for(let n=1;n<=30;n++)if(!seen.has('c'+String(n).padStart(2,'0')))throw Error('기존 무료 탈것 누락');
  return result;
}
function shopCatalogPlan_(){
  shopTxSheet_();shopOwnSheet_(false);shopReceiptSheet_(false);
  const merchant=shopAccount_(PKSHOP.MERCHANT);
  if(!merchant||merchant.status!=='ACTIVE'||merchant.role!=='MASTER')throw Error('활성 SHOP 계좌 확인 실패');
  const desired=shopLoadOfficialCatalog_(),existing=shopDb_('v9/shop/catalog','get')||{};
  for(const [id,old] of Object.entries(existing)){
    const item=desired[id];
    if(!item||!old||old.id!==id||old.name!==item.name||old.category!==item.category||old.price!==item.price)throw Error('기존 상품 변경 또는 누락: '+id);
  }
  const additions={};
  for(const [id,item] of Object.entries(desired))if(!existing[id])additions[id]=item;
  return {additions,totalCatalogItems:Object.keys(desired).length};
}
/** Read-only preflight; no writes to Firebase, bank or ownership. */
function shopCheckCatalog(){
  const plan=shopCatalogPlan_();
  const report={newItems:Object.values(plan.additions),totalCatalogItems:plan.totalCatalogItems,paymentsStateUnchanged:true};
  console.log(JSON.stringify(report));return report;
}
/** Explicit teacher approval; append only, under the same lock as settlement. */
function shopPublishCatalog(){
  const lock=LockService.getScriptLock();lock.waitLock(20000);
  try{
    const plan=shopCatalogPlan_();
    if(Object.keys(plan.additions).length)shopDb_('v9/shop/catalog','patch',plan.additions);
    const report={newItems:Object.keys(plan.additions),totalCatalogItems:plan.totalCatalogItems,paymentsStateUnchanged:true,existingStockPreserved:true};
    console.log(JSON.stringify(report));return report;
  }finally{lock.releaseLock();}
}

/** Time trigger worker; only processes requests when the teacher explicitly enables purchases. */
function shopTick(){
  const lock=LockService.getScriptLock();if(!lock.tryLock(2000))return;
  try{
    if(PropertiesService.getScriptProperties().getProperty('PKSHOP_PAYMENTS_ENABLED')!=='true')return;
    if(shopDb_('v9/shop/enabled','get')!==true)return;
    const all=shopDb_('v9/shop/requests','get')||{};let count=0;
    const remainingByStudent=Object.create(null);
    for(const [uid,requests] of Object.entries(all)){
      if(!/^bank-501\d{2}$/.test(uid))continue;
      for(const [requestId,request] of Object.entries(requests||{})){
        if(count>=PKSHOP.MAX_BATCH)break;
        if(!/^[A-Za-z0-9_-]{12,40}$/.test(requestId)||request.status)continue;
        const itemId=String(request.itemId||'');count++;
        try{shopPurchase_(uid,requestId,itemId,remainingByStudent);}
        catch(error){console.error('퍼플킷 구매 처리 재시도 필요',uid,requestId,String(error.message||error));}
      }
      if(count>=PKSHOP.MAX_BATCH)break;
    }
    shopSyncBalances_();
  }finally{lock.releaseLock();}
}
/** Read-only diagnostics: no currency writes and no shop activation. */
function shopVerifyBackend(){
  const ss=shopSS_();shopTxSheet_();shopOwnSheet_(false);shopReceiptSheet_(false);
  const enabled=shopDb_('v9/shop/enabled','get');
  return {spreadsheet:ss.getName(),enabled,catalogCount:Object.keys(shopCatalog_()).length,
    shopAccountActive:shopAccount_(PKSHOP.MERCHANT)?.status==='ACTIVE'};
}
/** Run only after separate buyer-side tests and teacher confirmation. */
function shopEnablePayments(){
  const preflight=shopVerifyBackend();
  if(preflight.enabled!==false||!preflight.shopAccountActive)
    throw Error('결제 OFF와 활성 상점 계좌를 먼저 확인해야 합니다.');
  const published=shopDb_('v9/shop/catalog','get')||{};
  for(let n=1;n<=7;n++){
    const id='b'+String(n).padStart(2,'0');
    if(published[id]?.price!==100||published[id]?.category!=='background')
      throw Error('Firebase 상품 목록에 100원 배경 상품이 준비되지 않았습니다.');
  }
  if(typeof Sheets==='undefined')throw Error('고급 Google Sheets API가 추가되지 않았습니다.');
  PropertiesService.getScriptProperties().setProperty('PKSHOP_PAYMENTS_ENABLED','true');
  shopDb_('v9/shop/enabled','put',true);
  const current=ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()==='shopTick');
  if(!current)ScriptApp.newTrigger('shopTick').timeBased().everyMinutes(1).create();
  return '퍼플킷 구매를 활성화했습니다. 1분 간격 처리이며, 작업 알림/실행 기록을 주기적으로 확인하세요.';
}
function shopDisablePayments(){
  shopDb_('v9/shop/enabled','put',false);
  PropertiesService.getScriptProperties().setProperty('PKSHOP_PAYMENTS_ENABLED','false');
  return '새 구매 요청 접수를 중지했습니다.';
}


/**
 * Read-only migration/financial preflight for the teacher.
 * Does not call Firebase, create a sheet, write a transaction or enable a trigger.
 * Returns aggregate counts only; never returns student names/passwords or balances.
 */
function shopReadOnlyAudit(){
  const ss=shopSS_();
  const summary={bankSpreadsheetFound:true,finance:{
    ledgerSheet:false,studentAccounts:0,storeAccountValid:false
  },legacy:{catalogItems:0,ownershipRecords:0,equipmentRecords:0,oldPurchaseTransactions:0},
    newStore:{ownedSheetExists:!!ss.getSheetByName(PKSHOP.OWN),
      receiptSheetExists:!!ss.getSheetByName(PKSHOP.RECEIPTS)},
    paymentsEnabled:PropertiesService.getScriptProperties().getProperty('PKSHOP_PAYMENTS_ENABLED')==='true'};
  const accountSheet=ss.getSheetByName(PKSHOP.ACCOUNT);
  if(!accountSheet)throw Error('계좌 시트를 찾을 수 없습니다.');
  const accounts=accountSheet.getLastRow()>1?accountSheet.getRange(2,1,accountSheet.getLastRow()-1,8).getValues():[];
  summary.finance.studentAccounts=accounts.filter(r=>/^501\d{2}$/.test(String(r[0]))&&String(r[6]).toUpperCase()==='ACTIVE'&&String(r[7]).toUpperCase()==='STUDENT').length;
  const store=accounts.find(r=>String(r[0])===PKSHOP.MERCHANT);
  summary.finance.storeAccountValid=!!store&&String(store[6]).toUpperCase()==='ACTIVE'&&String(store[7]).toUpperCase()==='MASTER';
  for(const [name,key] of [
    ['캐릭터아이템','catalogItems'],
    ['캐릭터보유','ownershipRecords'],
    ['캐릭터장착','equipmentRecords']
  ]){
    const sh=ss.getSheetByName(name);
    if(!sh||sh.getLastRow()<2)continue;
    const rows=sh.getRange(2,1,sh.getLastRow()-1,1).getValues();
    summary.legacy[key]=rows.filter(r=>String(r[0]||'').trim()!=='').length;
  }
  const tx=ss.getSheetByName(PKSHOP.TX);
  summary.finance.ledgerSheet=!!tx;
  if(tx&&tx.getLastRow()>1){
    const columns=tx.getRange(1,1,1,tx.getLastColumn()).getDisplayValues()[0];
    const purposeColumn=columns.indexOf('거래목적')+1,referenceColumn=columns.indexOf('참조거래ID')+1;
    if(!purposeColumn||!referenceColumn)throw Error('기존 원장의 필수 열을 찾지 못했습니다.');
    const purposes=tx.getRange(2,purposeColumn,tx.getLastRow()-1,1).getDisplayValues();
    const refs=tx.getRange(2,referenceColumn,tx.getLastRow()-1,1).getDisplayValues();
    for(let i=0;i<purposes.length;i++)if(/아바타구매|캐릭터구매/.test(String(purposes[i][0]))||/^AV11-/.test(String(refs[i][0])))summary.legacy.oldPurchaseTransactions++;
  }
  return summary;
}

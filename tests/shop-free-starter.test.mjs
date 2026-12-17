import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const source=read('bank-finance-appscript/PurplekitSettlement.gs');
function fixture(){
  const accounts=[
    ['50154','테스트 학생1','PRIVATE',0,0,800,'ACTIVE','STUDENT'],
    ['50155','테스트 학생2','PRIVATE',0,0,900,'ACTIVE','STUDENT'],
    ['50156','중지 학생','PRIVATE',0,0,300,'INACTIVE','STUDENT'],
    ['10154','기존 계좌','PRIVATE',0,0,500,'ACTIVE','STUDENT']
  ];
  const data=[['50154','a01','old','PKSTART'],['50154','a02','old','legacy']];
  const writes=[];
  const owner={getLastRow:()=>data.length+1,getRange:(row,col,len,count)=>({
    setValues(rows){assert.equal(row,data.length+2); assert.equal(col,1);assert.equal(count,4);assert.equal(len,rows.length);data.push(...rows);writes.push(...rows)}
  })};
  const ctx=createContext({CFG:{SSID:'dummy-sheet'},Utilities:{formatDate:()=> '2026-12-02 16:30:00'}});
  runInContext(source,ctx);
  ctx.shopOwnSheet_=()=>owner;
  ctx.shopSheet_=()=> 'accounts';
  ctx.shopRows_=sh=>sh==='accounts'?accounts:data;
  return {ctx,data,writes};
}
test('legacy 20-character catalog is permanently free',()=>{
 const {ctx}=fixture();
 const catalog=ctx.shopCatalog_();
 assert.equal(Object.keys(catalog).length,65);
 for(let i=1;i<=20;i++){
  const id='a'+String(i).padStart(2,'0');
  assert.equal(catalog[id].price,0,id);
  assert.equal(catalog[id].category,'avatar');
 }
 for(let i=21;i<=38;i++){
  const id='a'+i;
  assert.equal(catalog[id].price,200,id);
  assert.equal(catalog[id].category,'avatar');
 }
 for(let i=31;i<=35;i++){
  const id='c'+i;
  assert.equal(catalog[id].price,200,id);
  assert.equal(catalog[id].category,'car');
 }
 assert.equal(catalog.b00.price,0);
 assert.equal(catalog.b00.category,'background');
 for(let i=1;i<=7;i++){
  const id='b'+String(i).padStart(2,'0');
  assert.equal(catalog[id].price,100,id);
  assert.equal(catalog[id].category,'background');
 }
 for(let i=8;i<=12;i++){
  const id='b'+String(i).padStart(2,'0');
  assert.equal(catalog[id].price,300,id);
  assert.equal(catalog[id].category,'background');
 }
});
test('grant all 20 avatars to active bank students without duplicating ownership',()=>{
 const {ctx,data,writes}=fixture();
 const result=ctx.shopGrantAllExisting_();
 assert.equal(result.students,2);
 assert.equal(result.avatarsPerStudent,20);
 assert.equal(result.newOwnershipRows,38);
 assert.equal(writes.length,38);
 assert.ok(writes.every(row=>/^a(0[1-9]|1[0-9]|20)$/.test(row[1])), 'Paid background must never be given to all students');
 assert.equal(data.filter(row=>row[1].startsWith('b')).length,0);
 assert.equal(data.filter(row=>row[0]==='50154').length,20);
 assert.equal(data.filter(row=>row[0]==='50155').length,20);
 assert.equal(data.filter(row=>row[0]==='50156').length,0);
 assert.equal(data.filter(row=>row[0]==='10154').length,0);
 assert.equal(data.filter(row=>row[0]==='50154'&&row[1]==='a02')[0][3],'legacy');
 assert.equal(ctx.shopGrantAllExisting_().newOwnershipRows,0);
});
test('grant command checks payment-disabled guards and only updates existing inventory/catalog mirror',()=>{
 assert.match(source,/function shopGrantExistingAvatars\(\)/);
 const grant=source.slice(source.indexOf('function shopGrantExistingAvatars()'),source.indexOf('/** One-time safe initialization'));
 assert.match(grant,/PKSHOP_PAYMENTS_ENABLED/);
 assert.match(grant,/shop\/enabled','get'/);
 assert.match(grant,/shopSyncOwned_\(\)/);
 assert.doesNotMatch(grant,/shopEnablePayments\(|shopPurchase_\(|shopTick\(|shopSyncBalances_\(|shopAppend_\(/);
 const helper=source.slice(source.indexOf('function shopGrantAllExisting_()'),source.indexOf('function shopGrantExistingAvatars()'));
 assert.doesNotMatch(helper,/거래내역|shopTxSheet_|shopReceiptSheet_|shopDb_/);
});
test('home presents three entries in a row and login keeps both student methods',()=>{
 const index=read('index.html'),style=read('home-layout.css'),login=read('login.html');
 assert.match(index,/class="arcade-theme home-page"/);
 assert.match(index,/class="entry-card student-card" href="login.html"/);
 assert.match(index,/class="entry-card shop-card" href="shop.html"/);
 assert.match(style,/repeat\(3,minmax\(0,1fr\)\)/);
 assert.match(style,/\.home-page \.student-card,\.home-page \.shop-card/);
 assert.match(login,/student-guest-start/);
 assert.match(login,/student-bank-start/);
});

test('new student onboarding sync mirrors bank balances and all 20 starter characters without a debit',()=>{
 const {ctx,data}=fixture(),calls=[];
 ctx.PropertiesService={getScriptProperties:()=>({getProperty:()=>null})};
 ctx.LockService={getScriptLock:()=>({waitLock:()=>{},releaseLock:()=>{}})};
 ctx.shopDb_=(path,method,value)=>{
  if(path==='v9/shop/enabled'&&method==='get')return false;
  if(path==='v9/shop/catalog'&&method==='get')return ctx.shopCatalog_();
  calls.push({path,method,value});
 };
 const result=ctx.shopSyncNewBankStudents();
 assert.equal(result.activeStudentAccounts,2);
 assert.equal(result.freeAvatarGrants,38);
 assert.equal(result.freeAvatarsPerStudent,20);
 assert.equal(result.paymentsEnabled,false);
 assert.equal(data.filter(r=>r[0]==='50154').length,20);
 assert.equal(data.filter(r=>r[0]==='50155').length,20);
 assert.equal(data.some(r=>r[1].startsWith('b')),false);
 assert.deepEqual(calls.map(c=>c.path),['v9/shop/owned','v9/shop/balances']);
 assert.equal(calls[1].value['bank-50154'].balance,800);
 assert.equal(calls[1].value['bank-50155'].balance,900);
 assert.equal(ctx.shopSyncNewBankStudents().freeAvatarGrants,0);
 assert.equal(calls.filter(c=>c.path==='v9/shop/balances').length,2);
});
test('manual onboarding sync fails closed if payments have already been enabled',()=>{
 const {ctx,data}=fixture();
 ctx.PropertiesService={getScriptProperties:()=>({getProperty:()=>null})};
 ctx.LockService={getScriptLock:()=>({waitLock:()=>{},releaseLock:()=>{}})};
 ctx.shopDb_=(path,method)=>path==='v9/shop/enabled'&&method==='get'?true:null;
 assert.throws(()=>ctx.shopSyncNewBankStudents(),/구매가 OFF/);
 assert.equal(data.length,2,'no ownership changed on rejected sync');
});
test('student account sync never calls the purchase or payment worker',()=>{
 const sourceCode=read('bank-finance-appscript/PurplekitSettlement.gs');
 const block=sourceCode.slice(sourceCode.indexOf('function shopSyncNewBankStudents()'),sourceCode.indexOf('function shopSyncBalances_()'));
 assert.match(block,/shopGrantAllExisting_\(\)/);
 assert.match(block,/shopSyncOwned_\(\)/);
 assert.match(block,/shopSyncBalances_\(\)/);
 assert.doesNotMatch(block,/shopPurchase_|shopTick\(|shopEnablePayments\(|batchUpdate|shopAppend_/);
});

test('new paid Joseon avatar SKUs are never auto-granted to existing students',()=>{
 const {ctx,data,writes}=fixture();
 const result=ctx.shopGrantAllExisting_();
 assert.equal(result.avatarsPerStudent,20);
 assert.ok(writes.every(row=>/^a(0[1-9]|1[0-9]|20)$/.test(row[1])));
 assert.equal(data.filter(r=>/^a(2[1-9]|3[0-8])$/.test(r[1])).length,0);
});

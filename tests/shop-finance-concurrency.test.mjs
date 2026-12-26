import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
const source=readFileSync(new URL('../bank-finance-appscript/PurplekitSettlement.gs',import.meta.url),'utf8');

function sandbox({balance=1000,owned=false,failMirror=false,staleFormula=false,unpublishedCar=false,unpublishedIllustrated=false}={}){
 const state={starting:balance,tx:[],receipts:[],inventory:owned?[['50154','a39','old','legacy']]:[],
  approved:[],rejected:[],commits:0,failMirror};
 const env={
   CFG:{SSID:'test-bank-no-live-money'},
   Utilities:{formatDate:()=>'2026-12-01 23:00:00'},
   SpreadsheetApp:{flush(){}},
   Sheets:{Spreadsheets:{batchUpdate({requests}){
      // In production Sheets API validates/commits these together, not in 3 separate calls.
      assert.equal(requests.length,3);
      for(const {sheet,obj} of requests){
       if(sheet==='tx')state.tx.push(obj);
       if(sheet==='owned')state.inventory.push([obj.studentId,obj.itemId,obj.acquiredAt,obj.txId]);
       if(sheet==='receipts')state.receipts.push([obj.requestKey,obj.studentId,obj.itemId,obj.price,obj.txId,obj.createdAt]);
      }
      state.commits++;
   }}}
 };
 const ctx=createContext(env);
 runInContext(source+'\n;globalThis.__purchase=shopPurchase_;',ctx);
 // The tests replace sheet/database I/O only. The actual shopPurchase_ control
 // flow, price list, accounting guards and receipt retry logic are executed.
 // Simulate a future premium SKU while the original 20 are permanently free.
 ctx.shopCatalog_=()=>({a39:{id:'a39',price:250,category:'avatar'},a40:{id:'a40',price:200,category:'avatar'},b01:{id:'b01',price:100,category:'background'},b02:{id:'b02',price:100,category:'background'},b08:{id:'b08',price:300,category:'background'},b09:{id:'b09',price:300,category:'background'},b10:{id:'b10',price:300,category:'background'},b11:{id:'b11',price:300,category:'background'},b12:{id:'b12',price:300,category:'background'},b13:{id:'b13',price:300,category:'background'},b14:{id:'b14',price:300,category:'background'},b15:{id:'b15',price:300,category:'background'},b16:{id:'b16',price:300,category:'background'},b17:{id:'b17',price:300,category:'background'},b18:{id:'b18',price:300,category:'background'},b19:{id:'b19',price:300,category:'background'},b20:{id:'b20',price:300,category:'background'},b21:{id:'b21',price:300,category:'background'},b22:{id:'b22',price:300,category:'background'},b23:{id:'b23',price:300,category:'background'},b24:{id:'b24',price:300,category:'background'},b25:{id:'b25',price:300,category:'background'},b26:{id:'b26',price:300,category:'background'},b27:{id:'b27',price:300,category:'background'},b28:{id:'b28',price:300,category:'background'},b29:{id:'b29',price:300,category:'background'},b30:{id:'b30',price:300,category:'background'},b31:{id:'b31',price:300,category:'background'},b32:{id:'b32',price:300,category:'background'},b33:{id:'b33',price:300,category:'background'},a21:{id:'a21',price:200,category:'avatar'},a22:{id:'a22',price:200,category:'avatar'},a27:{id:'a27',price:200,category:'avatar'},a28:{id:'a28',price:200,category:'avatar'},a29:{id:'a29',price:200,category:'avatar'},a30:{id:'a30',price:200,category:'avatar'},a31:{id:'a31',price:200,category:'avatar'},a32:{id:'a32',price:200,category:'avatar'},a33:{id:'a33',price:200,category:'avatar'},a34:{id:'a34',price:200,category:'avatar'},a35:{id:'a35',price:200,category:'avatar'},a36:{id:'a36',price:200,category:'avatar'},a37:{id:'a37',price:200,category:'avatar'},a38:{id:'a38',price:200,category:'avatar'},c31:{id:'c31',price:200,category:'car'},c32:{id:'c32',price:200,category:'car'},c33:{id:'c33',price:200,category:'car'},c34:{id:'c34',price:200,category:'car'},c35:{id:'c35',price:200,category:'car'},c36:{id:'c36',price:200,category:'car'},c37:{id:'c37',price:200,category:'car'},c38:{id:'c38',price:200,category:'car'},c39:{id:'c39',price:200,category:'car'},c40:{id:'c40',price:200,category:'car'},c41:{id:'c41',price:200,category:'car'},c42:{id:'c42',price:200,category:'car'},c43:{id:'c43',price:200,category:'car'}});
 ctx.shopAccount_=id=>id==='50154'
   ? {id:'50154',name:'학생(테스트)',balance:staleFormula?state.starting:state.starting-state.tx.reduce((s,r)=>s+r.금액,0),role:'STUDENT',status:'ACTIVE'}
   : id==='SHOP'?{id:'SHOP',name:'상점',balance:0,role:'MASTER',status:'ACTIVE'}:null;
 ctx.shopReceiptSheet_=()=> 'receipts';
 ctx.shopOwnSheet_=()=> 'owned';
 ctx.shopTxSheet_=()=> 'tx';
 ctx.shopRows_=(sheet)=>sheet==='receipts'?state.receipts:sheet==='owned'?state.inventory:state.tx;
 ctx.shopAppend_=(sheet,headers,obj)=>({sheet,obj});
 ctx.shopDb_=(path,method,value)=>{
  if(path.startsWith('v9/shop/catalog/')&&method==='get'){
   const id=path.split('/').at(-1),item=ctx.shopCatalog_()[id];
   if(id.startsWith('c')&&unpublishedCar||/^b(0[8-9]|1[0-9]|2[0-9]|3[0-3])$/.test(id)&&unpublishedIllustrated)return null;
   return item?{...item,name:item.name||id}:null;
  }
  return {path,method,value};
 };
 ctx.shopApprove_=(uid,req,item,price,txId,sid)=>{
   if(state.failMirror){state.failMirror=false;throw new Error('network timeout during mirror');}
   state.approved.push({uid,req,item,price,txId,sid});
 };
 ctx.shopReject_=(uid,req,reason)=>state.rejected.push({uid,req,reason});
 return {purchase:ctx.__purchase,state};
}
test('one successful purchase creates one debit, one ownership and one durable receipt',()=>{
 const {purchase,state}=sandbox({balance:400});
 purchase('bank-50154','-Ntest1-abcdef123456','a39');
 assert.equal(state.commits,1);
 assert.equal(state.tx.length,1);
 assert.equal(state.tx[0].금액,250);
 assert.equal(state.tx[0].출금ID,'50154');
 assert.equal(state.tx[0].입금ID,'SHOP');
 assert.equal(state.inventory.length,1);
 assert.equal(state.inventory[0][1],'a39');
 assert.equal(state.receipts.length,1);
 assert.equal(state.approved.length,1);
});
test('repeated request ID cannot debit twice after successful settlement',()=>{
 const {purchase,state}=sandbox({balance:400});
 purchase('bank-50154','-Ntest1-abcdef123456','a39');
 purchase('bank-50154','-Ntest1-abcdef123456','a39');
 assert.equal(state.commits,1);assert.equal(state.tx.length,1);assert.equal(state.receipts.length,1);
 assert.equal(state.approved.length,2);
});
test('Firebase mirror failure and retry do not produce another debit',()=>{
 const {purchase,state}=sandbox({balance:400,failMirror:true});
 assert.throws(()=>purchase('bank-50154','-Ntest1-abcdef123456','a39'),/network timeout/);
 assert.equal(state.commits,1);
 purchase('bank-50154','-Ntest1-abcdef123456','a39');
 assert.equal(state.commits,1);
 assert.equal(state.tx.length,1);
 assert.equal(state.approved.length,1);
});
test('insufficient bank balance, already owned and invalid SKU are rejected without debit',()=>{
 for(const scenario of [{balance:100},{balance:400,owned:true}]){
  const {purchase,state}=sandbox(scenario);
  purchase('bank-50154','-Ntest1-abcdef123456','a39');
  assert.equal(state.commits,0);assert.equal(state.tx.length,0);
  assert.equal(state.rejected.length,1);
 }
 const x=sandbox();
 x.purchase('bank-50154','-Ntest1-abcdef123456','a99');
 assert.equal(x.state.commits,0);assert.equal(x.state.rejected.length,1);
});
test('worker is intended only for bank project and locks with existing bank payments',()=>{
 assert.match(source,/SSID:CFG\.SSID/);
 assert.doesNotMatch(source,/PURPLEKIT_AUTH/);
 assert.match(source,/function shopTick\(\)\{[\s\S]*?LockService\.getScriptLock\(\)/);
 assert.match(source,/if\(!lock\.tryLock\(2000\)\)return/);
 assert.match(source,/PKSHOP_PAYMENTS_ENABLED/);
 assert.match(source,/shopDb_\('v9\/shop\/enabled','put',false\)/);
 assert.doesNotMatch(source,/api_studentTransfer/); // Leave deployed bank methods unchanged
});

test('two different purchases cannot exceed one bank balance even with stale sheet formulas',()=>{
 const {purchase,state}=sandbox({balance:400,staleFormula:true});
 const remaining=Object.create(null);
 purchase('bank-50154','-Ntest1-abcdef123456','a39',remaining); // 250
 purchase('bank-50154','-Ntest2-abcdef123456','a40',remaining); // 200 > 150
 assert.equal(state.commits,1);
 assert.equal(state.tx.length,1);
 assert.equal(state.rejected.length,1);
 assert.match(state.rejected[0].reason,/잔액/);
 assert.equal(remaining['50154'],150);
});

test('audit is read-only and reports only aggregate legacy counts',()=>{
 assert.match(source,/function shopReadOnlyAudit\(\)/);
 const block=source.slice(source.indexOf('function shopReadOnlyAudit()'));
 assert.doesNotMatch(block,/setValues|appendRow|batchUpdate|\.deleteRow|\.insertSheet|shopDb_\(/);
 assert.match(block,/oldPurchaseTransactions/);
 assert.match(block,/equipmentRecords/);
 assert.match(block,/ownershipRecords/);
 assert.doesNotMatch(block,/password:/);
});

test('real background SKU b01 charges exactly 100 and categorizes the original ledger transaction',()=>{
 const {purchase,state}=sandbox({balance:100});
 purchase('bank-50154','-Ntest4-abcdef123456','b01');
 assert.equal(state.commits,1);
 assert.equal(state.tx.length,1);
 assert.equal(state.tx[0].금액,100);
 assert.equal(state.tx[0].거래목적,'퍼플킷배경구매');
 assert.equal(state.inventory[0][1],'b01');
 assert.equal(state.receipts[0][3],100);
 purchase('bank-50154','-Ntest4-abcdef123456','b01');
 assert.equal(state.commits,1,'same request ID is never charged twice');
});

test('one 100-unit balance cannot buy two different colors in the same worker tick',()=>{
 const {purchase,state}=sandbox({balance:100,staleFormula:true});
 const remaining=Object.create(null);
 purchase('bank-50154','-Ntest5-abcdef123456','b01',remaining);
 purchase('bank-50154','-Ntest6-abcdef123456','b02',remaining);
 assert.equal(state.commits,1);
 assert.equal(state.tx[0].금액,100);
 assert.equal(state.rejected.length,1);
 assert.match(state.rejected[0].reason,/잔액/);
 assert.equal(remaining['50154'],0);
});



test('premium Joseon avatar a21 is charged 200 exactly once with an avatar receipt',()=>{
 const {purchase,state}=sandbox({balance:200});
 purchase('bank-50154','-Ntest7-abcdef123456','a21');
 assert.equal(state.commits,1);
 assert.equal(state.tx[0].금액,200);
 assert.equal(state.tx[0].거래목적,'퍼플킷캐릭터구매');
 assert.equal(state.inventory[0][1],'a21');
 assert.equal(state.receipts[0][3],200);
 purchase('bank-50154','-Ntest7-abcdef123456','a21');
 assert.equal(state.commits,1,'idempotency must prevent a second debit');
});

test('200-unit premium avatar declines on insufficient balance without ledger writes',()=>{
 const {purchase,state}=sandbox({balance:199});
 purchase('bank-50154','-Ntest8-abcdef123456','a22');
 assert.equal(state.commits,0);
 assert.equal(state.rejected.length,1);
 assert.match(state.rejected[0].reason,/잔액/);
});



test('new archer a27 and general a28 each charge 200 once and write canonical avatar receipts',()=>{
 for(const id of ['a27','a28','a29','a30','a31','a32','a33','a34','a35','a36','a37','a38']){
  const {purchase,state}=sandbox({balance:200});
  purchase('bank-50154','-Nbuild637-12345678',id);
  assert.equal(state.commits,1);
  assert.equal(state.tx[0].금액,200);
  assert.equal(state.tx[0].거래목적,'퍼플킷캐릭터구매');
  assert.equal(state.inventory[0][1],id);
  assert.equal(state.receipts[0][3],200);
  purchase('bank-50154','-Nbuild637-12345678',id);
  assert.equal(state.commits,1,'same request cannot debit twice');
 }
});


test('each premium ride c31-c43 debits exactly 200, credits SHOP and writes a ride ledger, one time only',()=>{
 for(const number of [31,32,33,34,35,36,37,38,39,40,41,42,43]){
  const id='c'+number;
  const {purchase,state}=sandbox({balance:200});
  purchase('bank-50154','-Nbuild639-00000000',id);
  assert.equal(state.commits,1,id);
  assert.equal(state.tx[0].금액,200);
  assert.equal(state.tx[0].거래목적,'퍼플킷탈것구매');
  assert.equal(state.tx[0].출금ID,'50154');
  assert.equal(state.tx[0].입금ID,'SHOP');
  assert.equal(state.inventory[0][1],id);
  assert.equal(state.receipts[0][3],200);
  purchase('bank-50154','-Nbuild639-00000000',id);
  assert.equal(state.commits,1,id+' duplicate charge');
 }
});
test('premium ride is rejected without published server SKU or enough cash',()=>{
 for(const scenario of [{balance:200,unpublishedCar:true},{balance:199}]){
  const {purchase,state}=sandbox(scenario);
  for(const id of ['c31','c36','c37','c38','c39','c40','c41','c42','c43']){
   purchase('bank-50154','-Nbuild639-low-'+id,id);
  }
  assert.equal(state.commits,0);
  assert.equal(state.rejected.length,9);
 }
});



test('illustrated backgrounds b08-b33 each cost 300 with exactly one ledger debit and one receipt',()=>{
 for(const id of ['b08','b09','b10','b11','b12','b13','b14','b15','b16','b17','b18','b19','b20','b21','b22','b23','b24','b25','b26','b27','b28','b29','b30','b31','b32','b33']){
  const {purchase,state}=sandbox({balance:300});
  purchase('bank-50154','-Nillustrated-300-test',id);
  assert.equal(state.commits,1,id);
  assert.equal(state.tx[0].금액,300);
  assert.equal(state.tx[0].거래목적,'퍼플킷배경구매');
  assert.equal(state.tx[0].입금ID,'SHOP');
  assert.equal(state.inventory[0][1],id);
  assert.equal(state.receipts[0][3],300);
  purchase('bank-50154','-Nillustrated-300-test',id);
  assert.equal(state.commits,1,id+' charged twice');
 }
});
test('300-unit illustrated backgrounds fail closed without published SKU or enough bank balance',()=>{
 for(const opts of [{balance:300,unpublishedIllustrated:true},{balance:299}]){
  const {purchase,state}=sandbox(opts);
  purchase('bank-50154','-Nillustrated-300-low','b08');
  assert.equal(state.commits,0);
  assert.equal(state.rejected.length,1);
 }
});

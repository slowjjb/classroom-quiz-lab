import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
import {makeRulesV9} from '../js/rules-v9.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const rules=JSON.parse(read('database.rules.json')).rules;
const teacher=rules.v2.versionCheck['.read'].match(/auth\.uid === '([A-Za-z0-9_-]+)'/)?.[1];

test('v9 shop generator matches checked-in rules and keeps existing teacher permissions',()=>{
 assert.ok(teacher);
 assert.deepEqual(JSON.parse(makeRulesV9(teacher)),{rules});
 assert.ok(rules.v2.rooms['$code'].members['$uid'].profile['.write'].includes('auth.uid'));
});

test('buyer can only create an immutable own purchase request with backend price',()=>{
 const shop=rules.v9.shop;
 assert.equal(shop.catalog['.write'],false);
 assert.equal(shop.enabled['.write'],false);
 assert.equal(shop.balances['$uid']['.write'],false);
 assert.equal(shop.owned['$uid']['.write'],false);
 const req=shop.requests['$uid']['$req'];
 assert.match(req['.write'],/bankStudent === true/);
 assert.match(req['.write'],/auth\.uid === \$uid/);
 assert.match(req['.write'],/!data\.exists\(\)/);
 assert.match(req['.write'],/shop\/enabled/);
 assert.match(req['.validate'],/itemId/);
 assert.match(req['.validate'],/createdAt/);
 assert.equal(req['$other']['.validate'],false);
 assert.match(shop.equipped['$uid']['.write'],/v9\/shop\/owned/);
 assert.ok(shop.requests['$uid']['$req'].itemId['.validate'].includes('b(0[1-9]|1[0-9]|2[01])'));
 assert.match(shop.requests['$uid']['$req'].itemId['.validate'],/c3\[1-5\]/);
 assert.match(shop.equipped['$uid'].backgroundId['.validate'],/v9\/shop\/owned/);
 assert.ok(rules.v2.rooms['$code'].members['$uid'].profile.backgroundId['.validate'].includes('b(0[0-9]|1[0-9]|2[01])'));
 assert.match(rules.v2.rooms['$code'].members['$uid'].profile.avatarId['.validate'],/v9\/shop\/owned/);
});

test('shop uses server-approved inventory and never lets clients choose price or balance',()=>{
 const shop=read('js/shop.js');
 assert.match(shop,/push\(ref\(db,'v9\/shop\/requests\/'\+state\.uid\)\)/);
 assert.match(shop,/await set\(newRef,\{itemId:id,createdAt:serverTimestamp\(\)\}\)/);
 assert.doesNotMatch(shop,/await set\(newRef,\{[^}]*price/);
 assert.match(shop,/v9\/shop\/balances/);
 assert.match(shop,/v9\/shop\/owned/);
 assert.match(read('shop.html'),/내 보관함/);
});

test('bank worker is syntax valid and batches bank debit, ownership and idempotency record atomically',()=>{
 const backend=read('bank-finance-appscript/PurplekitSettlement.gs');
 assert.doesNotThrow(()=>new Script(backend));
 assert.match(backend,/function shopTick\(\)/);
 assert.match(backend,/PKSHOP_PAYMENTS_ENABLED/);
 assert.match(backend,/function shopPrepare\(\)/);
 assert.match(backend,/function shopDisablePayments\(\)/);
 assert.match(backend,/function shopStageBackgroundCatalog\(\)/);
 assert.match(backend,/Sheets\.Spreadsheets\.batchUpdate\(\{requests\},PKSHOP\.SSID\)/);
 assert.match(backend,/const receipt=shopRows_\(receiptSh,6\)\.find/);
 assert.match(backend,/shopApprove_\(uid,reqId,itemId,Number\(receipt\[3\]\),String\(receipt\[4\]\),studentId\)/);
 assert.match(backend,/shopDb_\('v9\/shop\/enabled','put',false\)/);
 assert.doesNotMatch(backend,/google\.script\.run/);
});

test('all shop product assets resolve from the existing 20 PNG characters',()=>{
 const backend=read('bank-finance-appscript/PurplekitSettlement.gs');
 const assets=read('js/avatars.js');
 for(let i=1;i<=20;i++){
  const id='a'+String(i).padStart(2,'0');
  assert.ok(backend.includes("['"+id+"'"),id);
  assert.ok(assets.includes("id:'"+id+"'"),id);
 }
 assert.match(backend,/\\['a01','우주 탐험가',0\\]/);
});

test('shop login return is whitelisted and survives Apps Script return URL without query',()=>{
 const login=read('js/student-login.js');
 const html=read('shop.html');
 assert.match(html,/login\.html\?next=shop/);
 assert.match(login,/params\.get\('next'\)==='shop'/);
 assert.match(login,/sessionStorage\.setItem\(nextKey,'shop'\)/);
 assert.match(login,/sessionStorage\.getItem\(nextKey\)/);
 assert.match(login,/savedNext==='shop'\?new URL\('shop\.html',location\.href\):destination/);
 assert.match(login,/Guests cannot shop/);
});
test('shop preview equips already-owned avatar without turning payments on',()=>{
 const shop=read('js/shop.js');
 assert.ok(shop.includes('state.enabled?{avatarId:id,backgroundId:state.equipped.backgroundId'));
 const ownedBranch=shop.split('else if(owned){')[1]?.split('}else{')[0]||'';
 assert.doesNotMatch(ownedBranch,/action\.disabled/);
 assert.match(shop,/상점 구매는 현재 비활성화/);
});

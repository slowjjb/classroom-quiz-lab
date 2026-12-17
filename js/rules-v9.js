// Purplekit shop rules: catalog and balances mirror the bank, but only the
// trusted backend may grant ownership or write financial results.
import {makeRulesV8} from './rules-v8.js?v=1-catalog1';
const bank="auth != null && auth.token.firebase.sign_in_provider === 'custom' && auth.token.bankStudent === true && auth.uid === 'bank-' + auth.token.bankAccountId";
export function makeRulesV9(teacherUid){
 const data=JSON.parse(makeRulesV8(teacherUid));
 const r=data.rules;
 r.v9={shop:{
   enabled:{'.read':"auth != null",'.write':false},
   catalog:{'.read':"auth != null",'.write':false},
   balances:{"$uid":{'.read':bank+" && auth.uid === $uid",'.write':false}},
   owned:{"$uid":{'.read':bank+" && auth.uid === $uid",'.write':false}},
   equipped:{"$uid":{
     '.read':bank+" && auth.uid === $uid",
     '.write':bank+" && auth.uid === $uid && newData.exists() && newData.child('avatarId').isString() && root.child('v9/shop/owned/' + $uid + '/' + newData.child('avatarId').val()).val() === true && (!newData.child('backgroundId').exists() || newData.child('backgroundId').val() === 'b00' || (newData.child('backgroundId').isString() && root.child('v9/shop/owned/' + $uid + '/' + newData.child('backgroundId').val()).val() === true))",
     '.validate':"newData.hasChildren(['avatarId'])",
     avatarId:{'.validate':"newData.isString() && newData.val().matches(/^a[0-9]{2}$/) && root.child('v9/shop/catalog/' + newData.val()).child('id').val() === newData.val() && root.child('v9/shop/catalog/' + newData.val()).child('category').val() === 'avatar'"},
     backgroundId:{'.validate':"newData.isString() && newData.val().matches(/^b[0-9]{2}$/) && (newData.val() === 'b00' || (root.child('v9/shop/catalog/' + newData.val()).child('id').val() === newData.val() && root.child('v9/shop/catalog/' + newData.val()).child('category').val() === 'background' && root.child('v9/shop/owned/' + $uid + '/' + newData.val()).val() === true))"},
     '$other':{'.validate':false}
   }},
   requests:{"$uid":{
     '.read':bank+" && auth.uid === $uid",
     "$req":{
       '.write':bank+" && auth.uid === $uid && $req.matches(/^[-A-Za-z0-9_]{12,40}$/) && !data.exists() && newData.exists() && root.child('v9/shop/enabled').val() === true",
       '.validate':"newData.hasChildren(['itemId','createdAt'])",
       itemId:{'.validate':"newData.isString() && newData.val().matches(/^[abc][0-9]{2}$/) && root.child('v9/shop/catalog/' + newData.val()).child('id').val() === newData.val() && root.child('v9/shop/catalog/' + newData.val()).child('price').isNumber() && root.child('v9/shop/catalog/' + newData.val()).child('price').val() > 0 && root.child('v9/shop/catalog/' + newData.val()).child('price').val() <= 5000 && ((newData.val().matches(/^a[0-9]{2}$/) && root.child('v9/shop/catalog/' + newData.val()).child('category').val() === 'avatar') || (newData.val().matches(/^b[0-9]{2}$/) && root.child('v9/shop/catalog/' + newData.val()).child('category').val() === 'background') || (newData.val().matches(/^c[0-9]{2}$/) && root.child('v9/shop/catalog/' + newData.val()).child('category').val() === 'car'))"},
       createdAt:{'.validate':"newData.isNumber() && newData.val() >= now - 120000 && newData.val() <= now + 120000"},
       '$other':{'.validate':false}
     }
   }}
 }};
 // Bank users must not bypass purchases through the legacy room avatar picker.
 // Keep the previous behavior while the shop is disabled for rollout/testing.
 const profile=r.v2.rooms['$code'].members['$uid'].profile;
 profile.backgroundId={'.validate':"newData.isString() && newData.val().matches(/^b[0-9]{2}$/) && (newData.val() === 'b00' || (root.child('v9/shop/catalog/' + newData.val()).child('id').val() === newData.val() && root.child('v9/shop/catalog/' + newData.val()).child('category').val() === 'background' && auth.uid.matches(/^bank-501[0-9]{2}$/) && root.child('v9/shop/owned/' + auth.uid + '/' + newData.val()).val() === true))"};
 const old=profile.avatarId['.validate'];
 // Legacy guests may still choose free a01-a20. Premium a21-a26 MUST
 // have verified bank ownership even if the global shop is disabled.
 const premium="newData.isString() && newData.val().matches(/^a[0-9]{2}$/) && root.child('v9/shop/catalog/' + newData.val()).child('id').val() === newData.val() && root.child('v9/shop/catalog/' + newData.val()).child('category').val() === 'avatar' && auth.uid.matches(/^bank-501[0-9]{2}$/) && root.child('v9/shop/owned/' + auth.uid + '/' + newData.val()).val() === true";
 profile.avatarId['.validate']="(("+old+") || ("+premium+")) && (!(auth.uid.matches(/^bank-501[0-9]{2}$/) && root.child('v9/shop/enabled').val() === true) || root.child('v9/shop/owned/' + auth.uid + '/' + newData.val()).val() === true)";
 // Gate every existing permission, including inherited room permissions.
 const yearGate="(auth == null || (!auth.uid.matches(/^bank-501[0-9]{2}$/) && auth.token.bankStudent !== true) || (!root.child('v9/schoolYear').exists() || (root.child('v9/schoolYear').child('phase').val() === 'OPEN' && (root.child('v9/schoolYear').child('legacy').val() === true || (auth.token.schoolYear === root.child('v9/schoolYear').child('year').val() && auth.token.schoolEpoch === root.child('v9/schoolYear').child('epoch').val() && auth.token.auth_time >= root.child('v9/schoolYear').child('minAuthTime').val())))))";
 function gatePermissions(node){
  for(const [key,value] of Object.entries(node)){
   if((key==='.read'||key==='.write')&&(typeof value==='string'||value===true))node[key]='('+value+') && '+yearGate;
   else if(value&&typeof value==='object')gatePermissions(value);
  }
 }
 gatePermissions(r);
 r.v9.schoolYear={'.read':false,'.write':false};
 return JSON.stringify(data,null,2)+'\n';
}

// Purplekit shop rules: catalog and balances mirror the bank, but only the
// trusted backend may grant ownership or write financial results.
import {makeRulesV8} from './rules-v8.js';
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
     avatarId:{'.validate':"newData.isString() && newData.val().matches(/^a(0[1-9]|1[0-9]|2[0-9]|3[0-8])$/)"},
     backgroundId:{'.validate':"newData.isString() && newData.val().matches(/^b(0[0-9]|1[0-9]|2[01])$/) && (newData.val() === 'b00' || root.child('v9/shop/owned/' + $uid + '/' + newData.val()).val() === true)"},
     '$other':{'.validate':false}
   }},
   requests:{"$uid":{
     '.read':bank+" && auth.uid === $uid",
     "$req":{
       '.write':bank+" && auth.uid === $uid && $req.matches(/^[-A-Za-z0-9_]{12,40}$/) && !data.exists() && newData.exists() && root.child('v9/shop/enabled').val() === true",
       '.validate':"newData.hasChildren(['itemId','createdAt'])",
       itemId:{'.validate':"newData.isString() && newData.val().matches(/^(b(0[1-9]|1[0-9]|2[01])|a(2[1-9]|3[0-8])|c3[1-5])$/)"},
       createdAt:{'.validate':"newData.isNumber() && newData.val() >= now - 120000 && newData.val() <= now + 120000"},
       '$other':{'.validate':false}
     }
   }}
 }};
 // Bank users must not bypass purchases through the legacy room avatar picker.
 // Keep the previous behavior while the shop is disabled for rollout/testing.
 const profile=r.v2.rooms['$code'].members['$uid'].profile;
 profile.backgroundId={'.validate':"newData.isString() && newData.val().matches(/^b(0[0-9]|1[0-9]|2[01])$/) && (newData.val() === 'b00' || (auth.uid.matches(/^bank-501[0-9]{2}$/) && root.child('v9/shop/owned/' + auth.uid + '/' + newData.val()).val() === true))"};
 const old=profile.avatarId['.validate'];
 // Legacy guests may still choose free a01-a20. Premium a21-a26 MUST
 // have verified bank ownership even if the global shop is disabled.
 const premium="newData.isString() && newData.val().matches(/^a(2[1-9]|3[0-8])$/) && auth.uid.matches(/^bank-501[0-9]{2}$/) && root.child('v9/shop/owned/' + auth.uid + '/' + newData.val()).val() === true";
 profile.avatarId['.validate']="(("+old+") || ("+premium+")) && (!(auth.uid.matches(/^bank-501[0-9]{2}$/) && root.child('v9/shop/enabled').val() === true) || root.child('v9/shop/owned/' + auth.uid + '/' + newData.val()).val() === true)";
 return JSON.stringify(data,null,2)+'\n';
}

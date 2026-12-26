// v8: allow verified bank STUDENT accounts issued by our server-side Apps Script bridge.
// Keep all earlier v0-v7 rules and the teacher's Google UID protection intact.
import {makeRulesV7} from './rules-v7.js?v=1-catalog-ab180cdb';
export function makeRulesV8(teacherUid){
 const rules=JSON.parse(makeRulesV7(teacherUid));
 const old="(auth.token.firebase.sign_in_provider === 'anonymous' || auth.token.firebase.sign_in_provider === 'google.com')";
 const custom="(auth.token.firebase.sign_in_provider === 'custom' && auth.token.bankStudent === true && auth.uid === 'bank-' + auth.token.bankAccountId)";
 const next=old.slice(0,-1)+' || '+custom+')';
 function patch(v){
   if(typeof v==='string')return v.split(old).join(next);
   if(Array.isArray(v))return v.map(patch);
   if(v&&typeof v==='object')return Object.fromEntries(Object.entries(v).map(([k,value])=>[k,patch(value)]));
   return v;
 }
 const result=patch(rules);
 result.rules.v8={
   bankLoginReady:{'.read':"auth != null && auth.token.firebase.sign_in_provider === 'anonymous'",'.write':false},
   bankStudentCheck:{'.read':"auth != null && auth.token.firebase.sign_in_provider === 'custom' && auth.token.bankStudent === true && auth.uid === 'bank-' + auth.token.bankAccountId",'.write':false}
 };
 return JSON.stringify(result,null,2)+'\n';
}

// v7 adds Google-linked student accounts while preserving every v0-v6 rule.
// A Google student's writes remain limited to their own UID, just like guests.
import {makeRulesV6} from './rules-v6.js?v=1-catalog-e42ff3a0';

const anonymousProvider="auth.token.firebase.sign_in_provider === 'anonymous'";
const studentProvider="(auth.token.firebase.sign_in_provider === 'anonymous' || auth.token.firebase.sign_in_provider === 'google.com')";

export function makeRulesV7(teacherUid){
  if(!/^[A-Za-z0-9_-]{8,128}$/.test(teacherUid))throw Error('교사 UID가 올바르지 않습니다.');
  const previous=JSON.parse(makeRulesV6(teacherUid));
  function allowLinkedGoogle(value){
    if(typeof value==='string')return value.split(anonymousProvider).join(studentProvider);
    if(Array.isArray(value))return value.map(allowLinkedGoogle);
    if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([key,next])=>[key,allowLinkedGoogle(next)]));
    return value;
  }
  const rules=allowLinkedGoogle(previous);
  rules.rules.v7={
    // Read-only permissions sentinels: both checks must be published before
    // switching an existing anonymous UID to Google credentials.
    guestUpgradeCheck:{
      '.read':"auth != null && (auth.token.firebase.sign_in_provider === 'anonymous' || auth.token.firebase.sign_in_provider === 'google.com')",
      '.write':false
    },
    googleStudentCheck:{
      '.read':"auth != null && auth.token.firebase.sign_in_provider === 'google.com' && auth.uid !== '"+teacherUid+"'",
      '.write':false
    }
  };
  return JSON.stringify(rules,null,2)+'\n';
}

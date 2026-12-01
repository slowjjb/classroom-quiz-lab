// Non-authoritative display-name prefill only. Authentication is the Firebase
// custom-token UID and server-only bank password check, never this label.
export const BANK_DISPLAY_SESSION_KEY='quizlab-v2-bank-name-prefill';
export function cleanBankStudentName(value){
  // Account sheet labels look like "54 유태석". Remove roster number, not name.
  const cleaned=String(value||'').normalize('NFKC').trim()
    .replace(/^\d{1,3}\s+/u,'').replace(/\s+/gu,' ');
  if(!cleaned||cleaned.length>20||/[.#$\[\]\/\u0000-\u001f\u007f]/u.test(cleaned))return '';
  return cleaned;
}
export function saveBankStudentName(storage,uid,value){
  const name=cleanBankStudentName(value);
  if(!/^bank-501\d{2}$/.test(String(uid||''))||!name)return false;
  storage.setItem(BANK_DISPLAY_SESSION_KEY,JSON.stringify({uid,name}));
  return true;
}
export function getBankStudentName(storage,uid){
  if(!/^bank-501\d{2}$/.test(String(uid||'')))return '';
  try{
    const cached=JSON.parse(storage.getItem(BANK_DISPLAY_SESSION_KEY)||'null');
    if(cached?.uid!==uid)return '';
    return cleanBankStudentName(cached.name);
  }catch{return '';}
}

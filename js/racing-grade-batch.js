// Grade distinct students concurrently, but with a strict in-flight limit.
// Each student's nonce/score transaction remains managed by the caller.
export async function runRacingGradeBatch(items,limit,canContinue,grade){
 if(!Array.isArray(items)||!items.length)return;
 const workers=Math.max(1,Math.min(items.length,Math.floor(Number(limit))||1));
 let index=0;
 const work=async()=>{
  while(index<items.length&&canContinue()){
   const item=items[index++];
   await grade(item);
  }
 };
 await Promise.all(Array.from({length:workers},work));
}

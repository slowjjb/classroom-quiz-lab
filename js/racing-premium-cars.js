/**
 * PurpleKit premium racing catalog (Build 638).
 * All five PNG sprites are physically RIGHT-facing with transparent alpha.
 * The initial 30 cars remain free; premium prices must be approved before
 * a bank purchase endpoint is enabled. Do not invent pricing.
 */
export const PREMIUM_RACING_CARS=Object.freeze([
 {id:'c31',sprite:31,name:'판옥선',price:null,starter:false},
 {id:'c32',sprite:32,name:'거북선',price:null,starter:false},
 {id:'c33',sprite:33,name:'60년대 탱크',price:null,starter:false},
 {id:'c34',sprite:34,name:'최신 탱크',price:null,starter:false},
 {id:'c35',sprite:35,name:'미래 탱크',price:null,starter:false}
].map(car=>Object.freeze({...car,imageUrl:new URL('../images/vehicles/'+car.id+'.png?v=638',import.meta.url).href})));
export const RACING_TOTAL_CARS=35;
export const RACING_FREE_CARS=30;
export const premiumCarId=n=>{
 const number=Number(n);
 return Number.isInteger(number)&&number>=31&&number<=35?'c'+number:null;
};
export const ownsPremiumRacingCar=(n,uid,owned={})=>{
 const id=premiumCarId(n);
 return !!id&&/^bank-501[0-9]{2}$/.test(String(uid||''))&&owned?.[id]===true;
};
export const canUseRacingCar=(n,uid,owned={})=>{
 const number=Number(n);
 if(!Number.isInteger(number)||number<1||number>RACING_TOTAL_CARS)return false;
 return number<=RACING_FREE_CARS||ownsPremiumRacingCar(number,uid,owned);
};
// Only the browser presentation map is modified; no ownership is awarded here.
export function registerPremiumRacingSprites(){
 if(typeof window==='undefined')return;
 window.RACING_SPRITES=window.RACING_SPRITES||{};
 for(const car of PREMIUM_RACING_CARS)window.RACING_SPRITES[car.sprite]=car.imageUrl;
}

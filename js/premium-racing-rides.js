// Build 638: new premium racing rides. All artwork is already RIGHT-facing.
// No mirrored CSS should ever be applied to these or legacy car sprites.
// The teacher has not approved prices: no paid purchase is enabled yet.
export const PREMIUM_RIDES=Object.freeze([
  {id:'c31',sprite:31,name:'판옥선',starter:false,price:null},
  {id:'c32',sprite:32,name:'거북선',starter:false,price:null},
  {id:'c33',sprite:33,name:'60년대 탱크',starter:false,price:null},
  {id:'c34',sprite:34,name:'최신 탱크',starter:false,price:null},
  {id:'c35',sprite:35,name:'미래 탱크',starter:false,price:null}
].map(item=>Object.freeze({...item,imageUrl:new URL('../racing-assets/premium/'+item.id+'.png?v=638',import.meta.url).href})));
export const premiumRideForNumber=n=>PREMIUM_RIDES.find(ride=>ride.sprite===Number(n))||null;
export const racingRideImage=n=>premiumRideForNumber(n)?.imageUrl||globalThis.RACING_SPRITES?.[Number(n)]||'';
export const canUsePremiumRide=(uid,number,owned)=>Number(number)<=30||
  (/^bank-501\d{2}$/.test(String(uid||''))&&owned?.['c'+String(number)]===true);

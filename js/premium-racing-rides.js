// Premium racing rides are generated from catalog.json. All artwork is already RIGHT-facing.
// No mirrored CSS should ever be applied to these or legacy car sprites.
// Prices are approved, but purchases require the matching bank-server catalog to be published.
export const PREMIUM_RIDES=Object.freeze([
  {id:'c31',sprite:31,name:'판옥선',starter:false,price:200},
  {id:'c32',sprite:32,name:'거북선',starter:false,price:200},
  {id:'c33',sprite:33,name:'60년대 탱크',starter:false,price:200},
  {id:'c34',sprite:34,name:'최신 탱크',starter:false,price:200},
  {id:'c35',sprite:35,name:'미래 탱크',starter:false,price:200},
  {id:'c36',sprite:36,name:'항공모함',starter:false,price:200},
  {id:'c37',sprite:37,name:'구축함',starter:false,price:200},
  {id:'c38',sprite:38,name:'F-14 톰캣',starter:false,price:200},
  {id:'c39',sprite:39,name:'F-22 랩터',starter:false,price:200},
  {id:'c40',sprite:40,name:'열기구',starter:false,price:200},
  {id:'c41',sprite:41,name:'우주전함',starter:false,price:200},
  {id:'c42',sprite:42,name:'우주전투기',starter:false,price:200},
  {id:'c43',sprite:43,name:'로켓',starter:false,price:200}
].map(item=>Object.freeze({...item,imageUrl:new URL('../racing-assets/premium/'+item.id+'.png?v=639',import.meta.url).href})));
export const RACING_CAR_NUMBERS=Object.freeze([...Array.from({length:30},(_,i)=>i+1),...PREMIUM_RIDES.map(x=>x.sprite)]);
export const isKnownRacingCar=n=>Number.isInteger(Number(n))&&RACING_CAR_NUMBERS.includes(Number(n));
export const premiumRideForNumber=n=>PREMIUM_RIDES.find(ride=>ride.sprite===Number(n))||null;
export const racingRideImage=n=>premiumRideForNumber(n)?.imageUrl||globalThis.RACING_SPRITES?.[Number(n)]||'';
export const canUsePremiumRide=(uid,number,owned)=>isKnownRacingCar(number)&&(Number(number)<=30||
  (/^bank-501\d{2}$/.test(String(uid||''))&&owned?.['c'+String(number)]===true));

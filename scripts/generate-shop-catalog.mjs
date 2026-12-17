// catalog.json is the only editable item list. Regenerate checked-in browser lists.
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
const root=new URL('../',import.meta.url);
const read=p=>readFileSync(new URL(p,root),'utf8');
const write=(p,s)=>writeFileSync(new URL(p,root),s);
const raw=read('catalog.json'),doc=JSON.parse(raw),items=doc.items;
if(doc.schemaVersion!==1||!Array.isArray(items))throw Error('Invalid catalog');
const seen=new Set(),quote=s=>JSON.stringify(s);
for(const x of items){
 const n=Number(x.id?.slice(1)),category={a:'avatar',b:'background',c:'car'}[x.id?.[0]];
 if(!/^[abc][0-9]{2}$/.test(x.id)||seen.has(x.id)||x.category!==category||typeof x.name!=='string'||!x.name.trim()||!Number.isSafeInteger(x.price)||x.price<0||x.price>5000)throw Error('Invalid '+x.id);
 seen.add(x.id);
 const free=(category==='avatar'&&n>=1&&n<=20)||(category==='background'&&n===0)||(category==='car'&&n>=1&&n<=30);
 if(x.starter!==free||(free?x.price!==0:x.price===0)||(n===0&&category!=='background'))throw Error('Invalid free status '+x.id);
 if(category==='car'&&x.sprite!==n)throw Error('Invalid sprite '+x.id);
 const expected=category==='avatar'?'images/avatars/'+x.id+'.png':category==='car'&&!free?'racing-assets/premium/'+x.id+'.png':category==='background'&&x.finish==='illustration'?'images/backgrounds/'+x.id+'.webp':null;
 if(expected&&(x.imageUrl!==expected||!existsSync(new URL(expected,root))))throw Error('Missing asset '+x.id);
 if(category==='background'&&(!Array.isArray(x.colors)||x.colors.length!==2||!x.colors.every(c=>/^#[0-9A-Fa-f]{6}$/.test(c))||!['solid','illustration'].includes(x.finish)&&x.id!=='b00'||x.pattern!==null))throw Error('Invalid background '+x.id);
}
const sorted=items.slice().sort((a,b)=>a.id.localeCompare(b.id));
const subset=(category,starter)=>sorted.filter(x=>x.category===category&&(starter===undefined||x.starter===starter));
const strip=x=>{const {category,...rest}=x;return rest;};
const sq=s=>"'"+s.replaceAll("\\","\\\\").replaceAll("'","\\'")+"'";
const avatarRows=subset('avatar').map(x=>"{id:"+sq(x.id)+",name:"+sq(x.name)+",kind:"+sq(x.kind)+(x.starter?"":",price:"+x.price+",starter:false")+"}");
const rideRows=subset('car',false).map(x=>"{id:"+sq(x.id)+",sprite:"+x.sprite+",name:"+sq(x.name)+",starter:false,price:"+x.price+"}");
const generated={
 'js/avatars.js':read('js/avatars.js').replace(/(export const AVATARS = Object\.freeze\()\[[\s\S]*?\](\);)/,'$1[\n  '+avatarRows.join(',\n  ')+'\n]$2'),
 'js/shop-catalog-presets.js':read('js/shop-catalog-presets.js').replace(/(export const STARTER_CARS = Object\.freeze\()\[[\s\S]*?\](\);)/,'$1'+JSON.stringify(subset('car',true).map(strip),null,2)+'$2').replace(/(export const BACKGROUND_PRESETS = Object\.freeze\()\[[\s\S]*?\](\);)/,'$1'+JSON.stringify(subset('background').map(strip),null,2)+'$2'),
 'js/premium-racing-rides.js':read('js/premium-racing-rides.js').replace(/(export const PREMIUM_RIDES=Object\.freeze\()\[[\s\S]*?\](\.map\()/,'$1[\n  '+rideRows.join(',\n  ')+'\n]$2')
};
for(const [p,s] of Object.entries(generated))write(p,s);
console.log('Generated '+items.length+' items. Update dependent module cache keys when publishing.');

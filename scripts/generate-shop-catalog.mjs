// catalog.json is the only editable item list. Regenerate checked-in browser lists.
import {readFileSync,writeFileSync,existsSync,readdirSync} from 'node:fs';
const root=new URL('../',import.meta.url);
const read=p=>readFileSync(new URL(p,root),'utf8');
const write=(p,s)=>writeFileSync(new URL(p,root),s);
const raw=read('catalog.json'),doc=JSON.parse(raw),items=doc.items;
if(doc.schemaVersion!==1||!Array.isArray(items))throw Error('Invalid catalog');
const seen=new Set();
for(const x of items){
 const n=Number(x.id?.slice(1)),category={a:'avatar',b:'background',c:'car'}[x.id?.[0]];
 if(!/^[abc][0-9]{2}$/.test(x.id)||seen.has(x.id)||x.category!==category||typeof x.name!=='string'||!x.name.trim()||x.name.length>80||/[\u0000-\u001f\u007f]/.test(x.name)||!Number.isSafeInteger(x.price)||x.price<0||x.price>5000)throw Error('Invalid '+x.id);
 seen.add(x.id);
 const free=(category==='avatar'&&n>=1&&n<=20)||(category==='background'&&n===0)||(category==='car'&&n>=1&&n<=30);
 if(x.starter!==free||(free?x.price!==0:x.price===0)||(n===0&&category!=='background'))throw Error('Invalid free status '+x.id);
 if(category==='avatar'&&(typeof x.kind!=='string'||!x.kind.trim()||/[\u0000-\u001f\u007f]/.test(x.kind)))throw Error('Invalid avatar kind '+x.id);
 if(category==='car'&&x.sprite!==n)throw Error('Invalid sprite '+x.id);
 const expected=category==='avatar'?'images/avatars/'+x.id+(x.imageUrl==='images/avatars/'+x.id+'.gif'?'.gif':'.png'):category==='car'&&!free?'racing-assets/premium/'+x.id+'.png':category==='background'&&x.finish==='illustration'?'images/backgrounds/'+x.id+'.webp':null;
 if(expected&&(x.imageUrl!==expected||!existsSync(new URL(expected,root))))throw Error('Missing asset '+x.id);
 if(category==='background'&&(!Array.isArray(x.colors)||x.colors.length!==2||!x.colors.every(c=>/^#[0-9A-Fa-f]{6}$/.test(c))||!['solid','illustration'].includes(x.finish)&&x.id!=='b00'||x.pattern!==null))throw Error('Invalid background '+x.id);
}
const sorted=items.slice().sort((a,b)=>a.id.localeCompare(b.id));
const subset=(category,starter)=>sorted.filter(x=>x.category===category&&(starter===undefined||x.starter===starter));
const strip=x=>{const {category,...rest}=x;return rest;};
const sq=s=>"'"+s.replaceAll("\\","\\\\").replaceAll("'","\\'")+"'";
const avatarRows=subset('avatar').map(x=>"{id:"+sq(x.id)+",name:"+sq(x.name)+",kind:"+sq(x.kind)+(x.starter?"":",price:"+x.price+",starter:false")+(x.imageUrl.endsWith(".gif")?",imageUrl:"+sq(x.imageUrl):"")+"}");
const rideRows=subset('car',false).map(x=>"{id:"+sq(x.id)+",sprite:"+x.sprite+",name:"+sq(x.name)+",starter:false,price:"+x.price+"}");
const replaceArray=(s,re,body)=>{if(!re.test(s))throw Error('Generated array marker missing');return s.replace(re,(_,a,b)=>a+body+b)};
const generated={
 'js/avatars.js':replaceArray(read('js/avatars.js'),/(export const AVATARS = Object\.freeze\()\[[\s\S]*?\](\);)/,'[\n  '+avatarRows.join(',\n  ')+'\n]'),
 'js/shop-catalog-presets.js':replaceArray(replaceArray(read('js/shop-catalog-presets.js'),/(export const STARTER_CARS = Object\.freeze\()\[[\s\S]*?\](\);)/,JSON.stringify(subset('car',true).map(strip),null,2)),/(export const BACKGROUND_PRESETS = Object\.freeze\()\[[\s\S]*?\](\);)/,JSON.stringify(subset('background').map(strip),null,2)),
 'js/premium-racing-rides.js':replaceArray(read('js/premium-racing-rides.js'),/(export const PREMIUM_RIDES=Object\.freeze\()\[[\s\S]*?\](\.map\()/,'[\n  '+rideRows.join(',\n  ')+'\n]')
};
if(process.argv.includes('--check')){
 for(const [p,s] of Object.entries(generated))if(read(p)!==s)throw Error('Generated catalog is stale: '+p+'. Run node scripts/generate-shop-catalog.mjs');
 console.log('Generated browser catalogs match '+items.length+' approved items.');
}else{
 for(const [p,s] of Object.entries(generated))write(p,s);
 // FNV-1a only for cache identity, not for trust or security.
 let hash=2166136261;for(const c of raw)hash=Math.imul(hash^c.charCodeAt(0),16777619);
 const version='catalog-'+(hash>>>0).toString(16);
 const files=readdirSync(new URL('js/',root)).filter(x=>x.endsWith('.js'));
 const affected=new Set(['avatars.js','shop-avatar-bounds.js','shop-catalog-presets.js','premium-racing-rides.js','rules-v6.js','rules-v7.js','rules-v8.js','rules-v9.js','racing-garage-core.js','racing-car-reservations.js','racing-student-garage.js','racing-host-lobby.js','racing-host-game.js','racing-student-game.js','racing-results.js','join.js','rooms.js','shop.js','room-background-theme.css']);
 const refRe=/((?:\.\/|js\/)?)([a-zA-Z0-9_-]+\.(?:js|css))(\?v=[^'"\s<>]*)?(?=['"])/g;
 // Walk reverse import dependencies so parent modules are refreshed too.
 let changed=true;while(changed){changed=false;for(const file of files){if(affected.has(file))continue;const source=read('js/'+file);if([...source.matchAll(refRe)].some(m=>affected.has(m[2]))){affected.add(file);changed=true;}}}
 const update=s=>s.replace(refRe,(all,dir,file,q)=>{
  if(!affected.has(file))return all;
  const old=(q||'?v=1').replace(/-catalog(?:1|-[0-9a-f]+)$/,'');
  return dir+file+old+'-'+version;
 });
 for(const p of [...files.map(x=>'js/'+x),...readdirSync(root).filter(x=>x.endsWith('.html'))]){const before=read(p),after=update(before);if(before!==after)write(p,after);}
 console.log('Generated '+items.length+' items, cache version '+version);
}

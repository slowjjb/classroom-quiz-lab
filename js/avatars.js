/** PurpleKit 캐릭터 목록: 투명 PNG 및 GIF. 외부 이미지/CDN에 의존하지 않습니다. */
import {SHOP_AVATAR_BOUNDS} from './shop-avatar-bounds.js?v=1-fit2-catalog-a08acc70';
export const AVATARS = Object.freeze([
  {id:'a01',name:'우주 탐험가',kind:'사람'},
  {id:'a02',name:'별빛 마법사',kind:'사람'},
  {id:'a03',name:'스케이트 소년',kind:'사람'},
  {id:'a04',name:'푸른 기사',kind:'사람'},
  {id:'a05',name:'그림 화가',kind:'사람'},
  {id:'a06',name:'숲 탐험가',kind:'사람'},
  {id:'a07',name:'작은 과학자',kind:'사람'},
  {id:'a08',name:'그림자 닌자',kind:'사람'},
  {id:'a09',name:'별여우',kind:'동물'},
  {id:'a10',name:'냥이 탐정',kind:'동물'},
  {id:'a11',name:'달토끼',kind:'동물'},
  {id:'a12',name:'판다 대장',kind:'동물'},
  {id:'a13',name:'눈꽃 펭귄',kind:'동물'},
  {id:'a14',name:'아기 드래곤',kind:'상상 생물'},
  {id:'a15',name:'호랑이 용사',kind:'동물'},
  {id:'a16',name:'수중 친구',kind:'동물'},
  {id:'a17',name:'미니 로봇',kind:'로봇'},
  {id:'a18',name:'왕관 슬라임',kind:'상상 생물'},
  {id:'a19',name:'우주 외계인',kind:'상상 생물'},
  {id:'a20',name:'버섯 요정',kind:'상상 생물'},
  {id:'a21',name:'포졸',kind:'사람',price:200,starter:false},
  {id:'a22',name:'수문장',kind:'사람',price:200,starter:false},
  {id:'a23',name:'양반',kind:'사람',price:200,starter:false},
  {id:'a24',name:'왕',kind:'사람',price:200,starter:false},
  {id:'a25',name:'중전',kind:'사람',price:200,starter:false},
  {id:'a26',name:'궁녀',kind:'사람',price:200,starter:false},
  {id:'a27',name:'조선 궁수',kind:'사람',price:200,starter:false},
  {id:'a28',name:'조선 장수',kind:'사람',price:200,starter:false},
  {id:'a29',name:'남자 아이돌',kind:'사람',price:200,starter:false},
  {id:'a30',name:'여자 아이돌',kind:'사람',price:200,starter:false},
  {id:'a31',name:'떡볶이 장군',kind:'상상 생물',price:200,starter:false},
  {id:'a32',name:'컵라면 마법사',kind:'상상 생물',price:200,starter:false},
  {id:'a33',name:'오답 마왕',kind:'상상 생물',price:200,starter:false},
  {id:'a34',name:'일본 장수',kind:'사람',price:200,starter:false},
  {id:'a35',name:'일본 병사',kind:'사람',price:200,starter:false},
  {id:'a36',name:'명나라 장군',kind:'사람',price:200,starter:false},
  {id:'a37',name:'명나라 병사',kind:'사람',price:200,starter:false},
  {id:'a38',name:'영국 근위병',kind:'사람',price:200,starter:false},
  {id:'a39',name:'불꽃 마법사',kind:'사람',price:500,starter:false,imageUrl:'images/avatars/a39.gif'},
  {id:'a40',name:'땅 마법사',kind:'사람',price:500,starter:false,imageUrl:'images/avatars/a40.gif'},
  {id:'a41',name:'물 마법사',kind:'사람',price:500,starter:false,imageUrl:'images/avatars/a41.gif'},
  {id:'a42',name:'바람 마법사',kind:'사람',price:500,starter:false,imageUrl:'images/avatars/a42.gif'},
  {id:'a43',name:'번개 마법사',kind:'사람',price:500,starter:false,imageUrl:'images/avatars/a43.gif'},
  {id:'a44',name:'황금 창기사',kind:'사람',price:500,starter:false,imageUrl:'images/avatars/a44.gif'},
  {id:'a45',name:'에메랄드 검기사',kind:'사람',price:500,starter:false,imageUrl:'images/avatars/a45.gif'},
  {id:'a46',name:'황금 활 궁수',kind:'사람',price:500,starter:false,imageUrl:'images/avatars/a46.gif'},
  {id:'a47',name:'태양의 수호기사',kind:'사람',price:500,starter:false,imageUrl:'images/avatars/a47.gif'},
  {id:'a48',name:'패천도객',kind:'사람',price:500,starter:false,imageUrl:'images/avatars/a48.gif'},
  {id:'a49',name:'비취검희',kind:'사람',price:500,starter:false,imageUrl:'images/avatars/a49.gif'},
  {id:'a50',name:'금강무승',kind:'사람',price:500,starter:false,imageUrl:'images/avatars/a50.gif'},
  {id:'a51',name:'자운금희',kind:'사람',price:500,starter:false,imageUrl:'images/avatars/a51.gif'}
]);
const KNOWN = new Set(AVATARS.map(avatar=>avatar.id));
export const DEFAULT_AVATAR = 'a01';
export const avatarIdPattern = /^a(?:0[1-9]|[1-9][0-9])$/;
export function normalizeAvatarId(value){
  return typeof value==='string'&&KNOWN.has(value)?value:DEFAULT_AVATAR;
}
export function avatarInfo(value){
  const id=normalizeAvatarId(value);
  return AVATARS.find(avatar=>avatar.id===id);
}
export function avatarImageUrl(value){
  const info=avatarInfo(value);
  const path=info.imageUrl||`images/avatars/${info.id}.png`;
  return new URL(`../${path}?v=4.1`,import.meta.url).href;
}
export function createAvatarImage(value,{size='sm',decorative=false}={}){
  const img=document.createElement('img');
  const info=avatarInfo(value);
  const className=`avatar-pixel avatar-pixel--${size}`;
  img.className=className;
  img.src=avatarImageUrl(info.id);
  img.alt=decorative?'':`${info.name} 캐릭터`;
  img.loading='lazy';
  img.decoding='async';
  img.width=size==='lg'?90:size==='md'?56:36;
  img.height=img.width;
  if(decorative)img.setAttribute('aria-hidden','true');
  const entry=SHOP_AVATAR_BOUNDS[info.id];
  if(!entry)return img;
  // Keep the original sprite and one fixed transform for every animation frame.
  // The outer element takes exactly the layout slot previously used by the img.
  const view=document.createElement('span');
  view.className=className+' avatar-pixel--fit';
  const {size:canvas,bounds:[x0,y0,x1,y1]}=entry;
  view.style.setProperty('--pk-fit-x',String(canvas/(x1-x0)));
  view.style.setProperty('--pk-fit-y',String(canvas/(y1-y0)));
  view.style.setProperty('--pk-fit-tx',String(-50*(x0+x1)/canvas)+'%');
  view.style.setProperty('--pk-fit-ty',String(-50*(y0+y1)/canvas)+'%');
  if(decorative)view.setAttribute('aria-hidden','true');
  img.className='avatar-fit-art';
  view.append(img);
  return view;
}

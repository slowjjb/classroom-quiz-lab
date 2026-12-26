/** Product previews. Legacy Racing's first 30 vehicles remain freely usable.
 * No premium purchase requests are sent from this module. */
export const STARTER_CARS = Object.freeze([
  {
    "id": "c01",
    "sprite": 1,
    "name": "레드 포뮬러",
    "price": 0,
    "starter": true
  },
  {
    "id": "c02",
    "sprite": 2,
    "name": "블루 터보",
    "price": 0,
    "starter": true
  },
  {
    "id": "c03",
    "sprite": 3,
    "name": "옐로 머슬",
    "price": 0,
    "starter": true
  },
  {
    "id": "c04",
    "sprite": 4,
    "name": "핑크 하트",
    "price": 0,
    "starter": true
  },
  {
    "id": "c05",
    "sprite": 5,
    "name": "그린 오프로더",
    "price": 0,
    "starter": true
  },
  {
    "id": "c06",
    "sprite": 6,
    "name": "경찰차",
    "price": 0,
    "starter": true
  },
  {
    "id": "c07",
    "sprite": 7,
    "name": "소방차",
    "price": 0,
    "starter": true
  },
  {
    "id": "c08",
    "sprite": 8,
    "name": "구급차",
    "price": 0,
    "starter": true
  },
  {
    "id": "c09",
    "sprite": 9,
    "name": "네온 스피더",
    "price": 0,
    "starter": true
  },
  {
    "id": "c10",
    "sprite": 10,
    "name": "레인보우 버스",
    "price": 0,
    "starter": true
  },
  {
    "id": "c11",
    "sprite": 11,
    "name": "블랙 팬텀",
    "price": 0,
    "starter": true
  },
  {
    "id": "c12",
    "sprite": 12,
    "name": "퍼플 번개",
    "price": 0,
    "starter": true
  },
  {
    "id": "c13",
    "sprite": 13,
    "name": "랠리 23",
    "price": 0,
    "starter": true
  },
  {
    "id": "c14",
    "sprite": 14,
    "name": "탐험 지프",
    "price": 0,
    "starter": true
  },
  {
    "id": "c15",
    "sprite": 15,
    "name": "옐로 택시",
    "price": 0,
    "starter": true
  },
  {
    "id": "c16",
    "sprite": 16,
    "name": "아이스크림 트럭",
    "price": 0,
    "starter": true
  },
  {
    "id": "c17",
    "sprite": 17,
    "name": "광산 덤프트럭",
    "price": 0,
    "starter": true
  },
  {
    "id": "c18",
    "sprite": 18,
    "name": "몬스터 트럭",
    "price": 0,
    "starter": true
  },
  {
    "id": "c19",
    "sprite": 19,
    "name": "통신 차량",
    "price": 0,
    "starter": true
  },
  {
    "id": "c20",
    "sprite": 20,
    "name": "골드 잠수차",
    "price": 0,
    "starter": true
  },
  {
    "id": "c21",
    "sprite": 21,
    "name": "드래곤",
    "price": 0,
    "starter": true
  },
  {
    "id": "c22",
    "sprite": 22,
    "name": "페가수스",
    "price": 0,
    "starter": true
  },
  {
    "id": "c23",
    "sprite": 23,
    "name": "유니콘",
    "price": 0,
    "starter": true
  },
  {
    "id": "c24",
    "sprite": 24,
    "name": "늑대 탈것",
    "price": 0,
    "starter": true
  },
  {
    "id": "c25",
    "sprite": 25,
    "name": "황소 수레",
    "price": 0,
    "starter": true
  },
  {
    "id": "c26",
    "sprite": 26,
    "name": "해적선",
    "price": 0,
    "starter": true
  },
  {
    "id": "c27",
    "sprite": 27,
    "name": "달 탐사차",
    "price": 0,
    "starter": true
  },
  {
    "id": "c28",
    "sprite": 28,
    "name": "호버 바이크",
    "price": 0,
    "starter": true
  },
  {
    "id": "c29",
    "sprite": 29,
    "name": "마법 빗자루",
    "price": 0,
    "starter": true
  },
  {
    "id": "c30",
    "sprite": 30,
    "name": "허스키 썰매",
    "price": 0,
    "starter": true
  }
]);
/** Background product prototypes. b00 is permanently free.
 * Seven flat pastel swatches are 100 class-bank currency each.
 * Prices are product specifications ONLY; purchase/equip remains disabled
 * until backend authorization, published rules and bank settlement are verified.
 * Future patterned finishes must be separate product IDs priced above 100. */
export const BACKGROUND_PRESETS = Object.freeze([
  {
    "id": "b00",
    "name": "기본 배경",
    "colors": [
      "#f5f8fd",
      "#e8effa"
    ],
    "starter": true,
    "price": 0,
    "finish": "default",
    "pattern": null
  },
  {
    "id": "b01",
    "name": "파스텔 민트",
    "colors": [
      "#DFF5ED",
      "#DFF5ED"
    ],
    "starter": false,
    "price": 100,
    "finish": "solid",
    "pattern": null
  },
  {
    "id": "b02",
    "name": "파스텔 하늘",
    "colors": [
      "#E1F0FF",
      "#E1F0FF"
    ],
    "starter": false,
    "price": 100,
    "finish": "solid",
    "pattern": null
  },
  {
    "id": "b03",
    "name": "파스텔 복숭아",
    "colors": [
      "#FFE5D7",
      "#FFE5D7"
    ],
    "starter": false,
    "price": 100,
    "finish": "solid",
    "pattern": null
  },
  {
    "id": "b04",
    "name": "파스텔 라벤더",
    "colors": [
      "#EDE3FF",
      "#EDE3FF"
    ],
    "starter": false,
    "price": 100,
    "finish": "solid",
    "pattern": null
  },
  {
    "id": "b05",
    "name": "파스텔 버터",
    "colors": [
      "#FFF3CF",
      "#FFF3CF"
    ],
    "starter": false,
    "price": 100,
    "finish": "solid",
    "pattern": null
  },
  {
    "id": "b06",
    "name": "파스텔 로즈",
    "colors": [
      "#FBE0ED",
      "#FBE0ED"
    ],
    "starter": false,
    "price": 100,
    "finish": "solid",
    "pattern": null
  },
  {
    "id": "b07",
    "name": "파스텔 세이지",
    "colors": [
      "#E9F0DB",
      "#E9F0DB"
    ],
    "starter": false,
    "price": 100,
    "finish": "solid",
    "pattern": null
  },
  {
    "id": "b08",
    "name": "수원화성 성벽",
    "colors": [
      "#E9F4FC",
      "#E9F4FC"
    ],
    "starter": false,
    "price": 300,
    "finish": "illustration",
    "pattern": null,
    "imageUrl": "images/backgrounds/b08.webp"
  },
  {
    "id": "b09",
    "name": "경복궁 궁궐",
    "colors": [
      "#EEF4FA",
      "#EEF4FA"
    ],
    "starter": false,
    "price": 300,
    "finish": "illustration",
    "pattern": null,
    "imageUrl": "images/backgrounds/b09.webp"
  },
  {
    "id": "b10",
    "name": "초가집 마을",
    "colors": [
      "#F6F2E8",
      "#F6F2E8"
    ],
    "starter": false,
    "price": 300,
    "finish": "illustration",
    "pattern": null,
    "imageUrl": "images/backgrounds/b10.webp"
  },
  {
    "id": "b11",
    "name": "조선 바닷가",
    "colors": [
      "#E7F6FF",
      "#E7F6FF"
    ],
    "starter": false,
    "price": 300,
    "finish": "illustration",
    "pattern": null,
    "imageUrl": "images/backgrounds/b11.webp"
  },
  {
    "id": "b12",
    "name": "조선 전쟁터",
    "colors": [
      "#EAF3E8",
      "#EAF3E8"
    ],
    "starter": false,
    "price": 300,
    "finish": "illustration",
    "pattern": null,
    "imageUrl": "images/backgrounds/b12.webp"
  },
  {
    "id": "b13",
    "name": "전장",
    "colors": [
      "#D5EAFB",
      "#D5EAFB"
    ],
    "starter": false,
    "price": 300,
    "finish": "illustration",
    "pattern": null,
    "imageUrl": "images/backgrounds/b13.webp"
  },
  {
    "id": "b14",
    "name": "일본 성",
    "colors": [
      "#DDE4FA",
      "#DDE4FA"
    ],
    "starter": false,
    "price": 300,
    "finish": "illustration",
    "pattern": null,
    "imageUrl": "images/backgrounds/b14.webp"
  },
  {
    "id": "b15",
    "name": "명나라 성",
    "colors": [
      "#F9E8E4",
      "#F9E8E4"
    ],
    "starter": false,
    "price": 300,
    "finish": "illustration",
    "pattern": null,
    "imageUrl": "images/backgrounds/b15.webp"
  },
  {
    "id": "b16",
    "name": "해전 준비 항구",
    "colors": [
      "#D3E4FC",
      "#D3E4FC"
    ],
    "starter": false,
    "price": 300,
    "finish": "illustration",
    "pattern": null,
    "imageUrl": "images/backgrounds/b16.webp"
  },
  {
    "id": "b17",
    "name": "아이돌 연습실",
    "colors": [
      "#E3D8FC",
      "#E3D8FC"
    ],
    "starter": false,
    "price": 300,
    "finish": "illustration",
    "pattern": null,
    "imageUrl": "images/backgrounds/b17.webp"
  },
  {
    "id": "b18",
    "name": "아이돌 공연장",
    "colors": [
      "#DCC9FA",
      "#DCC9FA"
    ],
    "starter": false,
    "price": 300,
    "finish": "illustration",
    "pattern": null,
    "imageUrl": "images/backgrounds/b18.webp"
  },
  {
    "id": "b19",
    "name": "편의점",
    "colors": [
      "#F3E5F4",
      "#F3E5F4"
    ],
    "starter": false,
    "price": 300,
    "finish": "illustration",
    "pattern": null,
    "imageUrl": "images/backgrounds/b19.webp"
  },
  {
    "id": "b20",
    "name": "포장마차",
    "colors": [
      "#F5D6B8",
      "#F5D6B8"
    ],
    "starter": false,
    "price": 300,
    "finish": "illustration",
    "pattern": null,
    "imageUrl": "images/backgrounds/b20.webp"
  },
  {
    "id": "b21",
    "name": "시험장",
    "colors": [
      "#F5E9D6",
      "#F5E9D6"
    ],
    "starter": false,
    "price": 300,
    "finish": "illustration",
    "pattern": null,
    "imageUrl": "images/backgrounds/b21.webp"
  },
  {
    "id": "b22",
    "name": "청죽림",
    "colors": [
      "#E2FDED",
      "#E2FDED"
    ],
    "starter": false,
    "price": 300,
    "finish": "illustration",
    "pattern": null,
    "imageUrl": "images/backgrounds/b22.webp"
  },
  {
    "id": "b23",
    "name": "소림 연무장",
    "colors": [
      "#FEF7EA",
      "#FEF7EA"
    ],
    "starter": false,
    "price": 300,
    "finish": "illustration",
    "pattern": null,
    "imageUrl": "images/backgrounds/b23.webp"
  },
  {
    "id": "b24",
    "name": "화산 절경",
    "colors": [
      "#D9EDFD",
      "#D9EDFD"
    ],
    "starter": false,
    "price": 300,
    "finish": "illustration",
    "pattern": null,
    "imageUrl": "images/backgrounds/b24.webp"
  },
  {
    "id": "b25",
    "name": "강호 객잔",
    "colors": [
      "#FCE3E0",
      "#FCE3E0"
    ],
    "starter": false,
    "price": 300,
    "finish": "illustration",
    "pattern": null,
    "imageUrl": "images/backgrounds/b25.webp"
  },
  {
    "id": "b26",
    "name": "월하정",
    "colors": [
      "#EAE1FD",
      "#EAE1FD"
    ],
    "starter": false,
    "price": 300,
    "finish": "illustration",
    "pattern": null,
    "imageUrl": "images/backgrounds/b26.webp"
  },
  {
    "id": "b27",
    "name": "비룡폭포",
    "colors": [
      "#D1F9FE",
      "#D1F9FE"
    ],
    "starter": false,
    "price": 300,
    "finish": "illustration",
    "pattern": null,
    "imageUrl": "images/backgrounds/b27.webp"
  },
  {
    "id": "b28",
    "name": "태양의 왕성",
    "colors": [
      "#FDF9E8",
      "#FDF9E8"
    ],
    "starter": false,
    "price": 300,
    "finish": "illustration",
    "pattern": null,
    "imageUrl": "images/backgrounds/b28.webp"
  },
  {
    "id": "b29",
    "name": "기사 훈련장",
    "colors": [
      "#FEEFDB",
      "#FEEFDB"
    ],
    "starter": false,
    "price": 300,
    "finish": "illustration",
    "pattern": null,
    "imageUrl": "images/backgrounds/b29.webp"
  },
  {
    "id": "b30",
    "name": "정령의 숲",
    "colors": [
      "#E5FBE4",
      "#E5FBE4"
    ],
    "starter": false,
    "price": 300,
    "finish": "illustration",
    "pattern": null,
    "imageUrl": "images/backgrounds/b30.webp"
  },
  {
    "id": "b31",
    "name": "달빛 요새",
    "colors": [
      "#E1E1FD",
      "#E1E1FD"
    ],
    "starter": false,
    "price": 300,
    "finish": "illustration",
    "pattern": null,
    "imageUrl": "images/backgrounds/b31.webp"
  },
  {
    "id": "b32",
    "name": "설원의 성채",
    "colors": [
      "#D8EFFE",
      "#D8EFFE"
    ],
    "starter": false,
    "price": 300,
    "finish": "illustration",
    "pattern": null,
    "imageUrl": "images/backgrounds/b32.webp"
  },
  {
    "id": "b33",
    "name": "왕국의 시장",
    "colors": [
      "#FEE5D7",
      "#FEE5D7"
    ],
    "starter": false,
    "price": 300,
    "finish": "illustration",
    "pattern": null,
    "imageUrl": "images/backgrounds/b33.webp"
  }
]);

// All card surfaces (teacher/student waiting rooms and store previews) use
// one trusted background ID. No CSS text or image URL is accepted from students.
export const backgroundPreset = id=>BACKGROUND_PRESETS.find(item=>item.id===id)||BACKGROUND_PRESETS[0];
export const validBackgroundId = id=>BACKGROUND_PRESETS.some(item=>item.id===id);

// Pattern layers are intentionally pre-approved CSS, never stored as student input.
// Adding a future patterned item only needs a new catalog ID and a pattern key.
// No patterned products are for sale in Build 635.
export const BACKGROUND_PATTERN_LAYERS=Object.freeze({
  'soft-dots':Object.freeze({
    image:'radial-gradient(circle,rgba(55,79,133,.15) 1.8px,transparent 2.4px)',
    size:'23px 23px'
  }),
  'soft-stripes':Object.freeze({
    image:'repeating-linear-gradient(130deg,transparent 0 18px,rgba(55,79,133,.075) 18px 21px)',
    size:'auto'
  })
});
export const backgroundPatternLayer = key =>
  Object.prototype.hasOwnProperty.call(BACKGROUND_PATTERN_LAYERS,key)
    ? BACKGROUND_PATTERN_LAYERS[key] : null;

export function applyCardBackground(element,id){
  const chosen=backgroundPreset(id);
  if(chosen.id==='b00'){
    // Restore the original default without affecting sizing or the avatar.
    for(const prop of ['background','background-color','--pk-card-base','--pk-card-pattern','--pk-card-pattern-size','--pk-card-art'])
      element.style.removeProperty(prop);
    element.removeAttribute('data-background-id');
    element.removeAttribute('data-background-finish');
    return;
  }
  const pattern=backgroundPatternLayer(chosen.pattern);
  element.style.setProperty('--pk-card-base',chosen.colors[0]);
  element.style.setProperty('--pk-card-pattern',pattern?.image||'none');
  element.style.setProperty('--pk-card-pattern-size',pattern?.size||'auto');
  // Image URLs come only from built-in, pre-approved product definitions.
  const art=chosen.finish==='illustration'&&chosen.imageUrl?`url("${chosen.imageUrl}")`:'none';
  element.style.setProperty('--pk-card-art',art);
  // Inline fallback keeps existing cards usable if the new stylesheet is cached.
  element.style.background=chosen.colors[0];
  element.dataset.backgroundId=chosen.id;
  element.dataset.backgroundFinish=chosen.finish||'solid';
}

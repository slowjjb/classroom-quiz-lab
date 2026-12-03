# 퍼플킷 조선 그림 배경 5종 — 각 300원 등록 및 운영 배포 안내

## 확정된 상품
| SKU | 상품 | 정가 | 카드 이미지 |
|---|---|---:|---|
| b08 | 수원화성 성벽 | 300원 | images/backgrounds/b08.webp |
| b09 | 경복궁 궁궐 | 300원 | images/backgrounds/b09.webp |
| b10 | 초가집 마을 | 300원 | images/backgrounds/b10.webp |
| b11 | 조선 바닷가 | 300원 | images/backgrounds/b11.webp |
| b12 | 조선 전쟁터 | 300원 | images/backgrounds/b12.webp |

- 출처: 사용자가 이 대화에서 승인한 5가지 그림. 가로가 긴 학생 카드에서 건물이 보이도록 원본을 잘라 640×160 WebP로 최적화.
- 그림은 왼쪽 캐릭터 영역을 비우고 오른쪽에 풍경을 두었음. 상점 미리보기·교사 대기실·학생 대기실에서 같은 Whitelist 이미지 적용.
- 기존 b00 기본 무료, b01~b07 단색 100원, 무료 캐릭터 20종과 무료 레이싱 탈것 30종, 프리미엄 캐릭터/탈것 가격 200원을 유지함.

## 앱 구현
- js/shop-catalog-presets.js: b08~b12 아이템 정의 + 승인된 WebP 이미지 경로 whitelist.
- room-background-theme.css: 단일 카드 전체에 artwork 한 번만 보이도록 background-size:cover, background-position:right center, 반복 없음. 캐릭터 PNG 자체 배경은 계속 투명.
- shop.js: 100원·300원 각각 서버 카탈로그와 일치할 때만 구매 버튼이 활성화; 상품 ID만 결제 요청, 클라이언트 가격 전송 금지. 보유 배경 장착/재입장 유지.
- js/join.js/js/rooms.js: 새 whitelist 사용. HTML의 캐시 쿼리를 bg640으로 교체.
- js/rules-v9.js, database.rules.json: b08~b12 구매 요청 허용, 보유자만 장착/대기실 프로필 적용, 비회원/타인 거부.
- bank-finance-appscript/PurplekitSettlement.gs: 5개 300원 상품 및 category=background, 미게시 상품 결제 차단, 기존 원장·영수증·보유권 1회 기록 및 중복결제 방어 유지. 신규 shopPublishIllustratedBackgrounds()는 기존 카탈로그 검증 후 5개만 PATCH하고 결제 상태/트리거/원장·잔액을 건드리지 않음.

## Github 코드 배포와 실제 구매 개시의 차이
GitHub PR 병합은 GitHub Pages 화면과 소스 코드를 업데이트하는 작업일 뿐, 운영 Firebase Realtime Database 규칙 게시 또는 원본 학급은행 Apps Script 프로젝트 설치, Firebase 상품 5종 게시를 대신하지 않는다. 추가 300원 상품은 운영 수동 배포 전 '구매 준비 중'이어야 한다. 기존 상품 결제 상태는 건드리지 않는다.

## 운영 적용 순서 (교사 수행)
1. 기존 Firebase RTDB **규칙 전체 백업** 후 main/database.rules.json 최신 전체 규칙을 Realtime Database > 규칙에서 게시. Firestore가 아님. v0~v8 게임 권한 유지.
2. 원본 교실은행웹앱 Apps Script의 PurplekitSettlement.gs 내용을 백업 후 GitHub main/bank-finance-appscript/PurplekitSettlement.gs 최신 전체 내용으로 해당 파일만 교체·저장. Code.gs, Index.html, 시트/수식과 기존 트리거(shopTick 1분)는 그대로.
3. Apps Script 함수 선택 → **shopPublishIllustratedBackgrounds() 1회 실행**. 기존 41종이 모두 게시돼 있었다면 46종. 이미 미게시된 다른 구형 SKU가 있다면 현재 상품 수 + 새 5종. 기존 가격/상태 유지. 실패 시 기존 상품 불일치 메시지만 확인하고 임의 초기화 금지.
4. 상점 배경 탭에서 b08~b12 300원 표시 및 미보유 상태 확인, 테스트 학급은행 계정(잔액 300원 이상)으로 **딱 한 개만 승인 구매**.
5. 1분 shopTick 처리 후 거래내역의 '퍼플킷배경구매' 300원 1건, SHOP 입금 300원, 퍼플킷구매기록 1건, 퍼플킷보유 1건, Firebase owned 1건, 학생 잔액 수식 300원 감소를 대조한다. 완료 전 주문 반복 금지.
6. 보관함에서 선택 → 교사/학생 대기실 및 새로고침/재접속에서 배경이 카드 전체를 채우되 캐릭터/이름/버튼이 잘 보이는지 점검. 학생 화면 폭·전광판에서 이미지 자르기 확인.

## 안전 주의
- 결제가 이미 켜져 있다면 shopEnablePayments() **재실행 금지**. 초기화용 shopPrepare()·shopGrantExistingAvatars()·shopStageBackgroundCatalog()도 재실행하지 않음.
- Firebase 규칙을 게시하지 않고 server item을 게시하면 상품이 보이더라도 구매 권한/장착이 거절될 수 있다. 모든 운영 게시 단계는 교사가 수동 수행.
- 긴급 시 shopDisablePayments()는 300원 신상품뿐 아니라 기존 상품도 모두 중지한다. 원장/영수증 확인 전까지 새 주문 반복 금지.

## 검증 기록
- 신규 상품 5개 WebP 파일 검사(640×160 배경용, 압축 용량 10KB 내외), 정적 시각·상품/가격·보안 회귀, 결제 중복 방지, Firebase emulator 검증을 포함해 GitHub CI 실행. 실제 학생 금융 거래는 수행하지 않는다.
- 실제 운영 Firebase 규칙 게시·은행 Apps Script 코드 설치·5개 카탈로그 PATCH·실거래 테스트 여부는 별도로 확인한 뒤 기록할 것.

# Build 639 — 신규 레이싱 탈것 5종, 각 200원 구매 연동

## 2026-12-03 사용자 가격 결정
최신 확정: `c31 판옥선`, `c32 거북선`, `c33 60년대 탱크`, `c34 최신 탱크`, `c35 미래 탱크` **모두 학급은행 화폐 200원**.
기존 무료 탈것 30종(c01–c30), 무료 캐릭터 20종(a01–a20), 신규 조선 캐릭터 8종(a21–a28 각 200원), 배경 b00 무료, b01–b07 100원 유지.
방향 기준은 전부 기존 레이싱 차와 같은 **오른쪽**. 이미지 바꾸기 / CSS 좌우 반전 금지. 384×384 투명 원본 사용.

## 구현 및 배포 범위 (GitHub main과 서버 분리)
- `js/premium-racing-rides.js`: `c31~c35`를 각 `price:200`, `starter:false`로 설정.
- `js/shop.js`: 자동차·탈것 탭 5종 가격 200원 표시. Firebase 실제 `v9/shop/catalog/c3*`의 **category='car' & price=200**과 전역 결제 ON, 학급은행 잔액 200원 이상 확인 전에는 **'200원 · 구매 준비 중'**을 표시. 미보유/잔액부족/결제중인 경우 비활성화. 구매 요청은 `itemId,createdAt`만 전송, 학생이 가격/잔액/보유권을 쓰지 않음. 차량 탭도 구매 내역 표시.
- `bank-finance-appscript/PurplekitSettlement.gs`: 서버 5개 `category:'car'`, `price:200`; 개별 주문마다 Firebase 실제 상품 존재와 가격을 재검증한 뒤 기존 은행 잔액·중복영수증·원장 결제 함수 사용. 원장 목적은 `퍼플킷탈것구매`; 보유권 `v9/shop/owned/bank-<학생ID>/cXX`로 자동 미러링. 기존 한 번에 20건 / 1분 트리거, 계좌와 결제 상태 유지.
- `js/rules-v9.js`, `database.rules.json`: c31–c35에 한해서 인증된 학급은행 학생의 구매 요청 생성 권한만 허용. 실제 구매 금액은 서버가 결정. 레이싱 c31–c35는 기존 Build638 규칙 그대로 본인 보유권 있어야 선택 가능.
- **실제 금융 서버, 실제 Firebase RTDB 규칙, 실제 Firebase 상품 목록은 GitHub PR 병합만으로 변경되지 않는다.** 학생의 현재 잔액, SHOP 수입, 구매기록, 보유권 및 트리거는 이 코드 준비 과정에서 변경하지 않음.

## 안전한 수동 배포 (실서비스 학급은행 계정에서)
1. GitHub CI 기능/금융 회귀 및 Firebase emulator 확인; 실서비스 기존 구매 100원 배경과 기존 무료 30종에 영향 없음을 검증.
2. Firebase Realtime Database 콘솔 → 규칙 화면에서 **현행 전체 규칙 백업** → `main/database.rules.json` **Build639 전체 규칙** 게시. Firestore가 아님. 이 규칙은 c31–c35 구매 요청 허용 + 보유권 없는 레이싱 탈것 선택 차단을 포함.
3. 원본 **교실은행웹앱 Apps Script**의 `PurplekitSettlement.gs` 내용 백업 → GitHub `main/bank-finance-appscript/PurplekitSettlement.gs`의 Build639 코드로 해당 파일만 교체/저장. `Code.gs`, `Index.html`, 시트/수식/계정/기존 레이싱 데이터는 변경하지 말 것. **웹 앱 신규 배포나 결제 재활성화가 필요하지 않으며, shopTick 기존 트리거 1개 유지**(현재 Apps Script 바인딩 그대로인 경우).
4. Apps Script 상단 함수 목록에서 **`shopPublishPremiumRides()`를 정확히 한 번 실행**. 기존 SKU가 모두 같은 이름/가격/종류인지 검사하고, 5종만 Firebase 카탈로그에 PATCH. 현재 실서비스 기존 카탈로그가 34종이면 **39종**, 이전 a27/a28을 이미 게시해 36종이면 **41종**. 기존 거래/잔액/영수증/보유권/결제 플래그/트리거를 변경하지 않음. 함수 반환값은 자동으로 실행 로그에 출력되지 않을 수 있으므로 실제 Firebase 카탈로그를 확인.
5. 상점 `https://slowjjb.github.io/classroom-quiz-lab/shop.html`에서 Ctrl+Shift+R 후 카테고리 '자동차·탈것' → c31~c35 가격 200원, **구매 가능** 확인. 구매 준비 중이면 Firebase 카탈로그와 해당 은행 계좌 잔액을 점검.
6. 실험 계정으로 200원짜리 판옥선 **1개만 구매 테스트**. 1분 shopTick 전후 요청/잔액 200원 1회 차감, SHOP 수입 200원 1회, 거래내역 '퍼플킷탈것구매' 1건, 구매 영수증 1건, `퍼플킷보유` 1건, 보관함 1건, 레이싱 학생·교사 대기실에서 새 탈것 31번이 선택되고 화면 오른쪽으로 주행하는지 검증. 실험 계좌 잔액 수식(D/E/F) 확인.
7. 반복 구매로 검사하지 말 것. 장애 시 Apps Script 실행/영수증/원장/보유권 서로 비교. 긴급 전체 신규 구매 차단은 `shopDisablePayments()`인데 기존 100원 배경도 함께 잠기므로 마지막 수단.

## 이전 두 조선 캐릭터 a27/a28 확인
실서비스 READ-ONLY 검사 당시 기본 무료 28종 + a21–a26 유료 6종으로 **카탈로그 34종**이 확인됨. `shopPublishPremiumRides()`는 a27/a28의 서버 게시 여부에 관계없이 5종만 추가하여 39종 또는 41종이 됨. 만약 a27/a28이 구매 준비 중으로 남아 있다면 **`shopPublishArcherGeneralAvatars()` 별도 실행**해서 기존 상품 41종 완성. 함수 순서는 보안 규칙→은행 코드→상품 등록 후 확인.

## 자동 검증
- 기능·금융: `tests/shop-finance-concurrency.test.mjs`에서 c31~c35 200원 1회 지출 / 1회 영수증 / 재시도 중복 차감 방지 / 잔액 부족 / 미게시 상품 거부 / 기존 34,36에서 카탈로그 안전 추가 테스트.
- `tests/shop-free-starter.test.mjs` 총 41개 서버 SKU, 무료 20종 유지·유료 200원 탈것 추가.
- `tests/shop-security.test.mjs`, `tests/shop-rules-emulator.test.mjs`: 신규 구매 UID와 요청 ID 허용 및 가격 조작 금지, 기존 레이싱 소유권 검증.
- `tests/firebase-published-rules-smoke.mjs`: 단계별 28,34,36,39,41종 읽기 전용 검사. **실제 Firebase 운영 규칙·상품은 여기서 게시하지 않음**.
- GitHub PR, CI 결과와 merge SHA는 검증/병합 후 Notion 최신 기록에 추가.

## 인수인계
Notion 퍼플킷 개선 기록 최신 Build639 항목 → 이 파일 → `main/version.json` 순으로 읽고 후속 작업. 지금은 **코드/자동 테스트 완료 상태와 Firebase/Apps Script 운영 수동 적용 대기를 구분**해야 함.

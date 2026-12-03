# PurpleKit Build 637 — 조선 궁수·장수 200원 신규 캐릭터 2종

## 확정 상품
| ID | 이름 | 가격 | 파일 | 비고 |
| --- | --- | ---: | --- | --- |
| `a27` | 조선 궁수 | 200원 | `images/avatars/a27.png` | 네이비·금 장식, 깃털 모자와 활 |
| `a28` | 조선 장수 | 200원 | `images/avatars/a28.png` | 붉은 갑옷, 털 장식 투구, 장검 대신 활을 지닌 장수 |

- 캐릭터 2종은 사용자가 최종 승인한 2026-12-03 2인 일러스트(왼쪽 궁수/오른쪽 장수)에서 추출. 이미지는 **각 256×256 RGBA 투명 PNG**. 배경 카드에 자연스럽게 중첩되며 교사용/학생용 대기실에서 기존 `createAvatarImage` 공유.
- 기존 a01~a20 (무료), a21~a26 (각 200원), 기본 레이싱 자동차 30종, b00 무료 및 b01~b07 각 100원 **변경 없음**.
- `js/avatars.js` a27, a28 추가, `avatarIdPattern`에서 28까지 인식, `js/shop.js`에서 두 상품은 Firebase 서버 카탈로그가 동일 ID/카테고리/가격을 광고할 때만 구매 버튼 열림.
- 보유권 없는 학생, 비회원은 구매·장착 불가. 기존 무료 캐릭터 선택창에는 a01~a20만 유지.
- 프런트 릴리스 `6.0.0-alpha.41 / Build 637`.

## 배포와 현금/학급은행 안전장치
1. GitHub main 병합은 **이미지/프런트/서버 코드 파일만 배포**한다. 학생 은행 원장이나 실제 Firebase 보안 규칙, 학교 Apps Script 프로젝트에는 자동으로 반영되지 않는다.
2. **기존 Firebase 전체 Realtime Database 규칙 백업** 후 Build637 통합 `database.rules.json`을 Firebase Realtime Database > 규칙에서 게시. 기존 권한 유지: a27~a28은 은행 사용자 본인 보유권 true여야 게임방 및 상점 장착 가능하고, 학생은 가격/잔액/보유권을 직접 쓸 수 없음.
3. **학급은행 Apps Script 기존 `PurplekitSettlement.gs` 백업** 후 GitHub `bank-finance-appscript/PurplekitSettlement.gs` 내용으로 해당 파일만 교체. `Code.gs`, `Index.html`, 기존 은행 원장과 학생 잔액 수식은 건드리지 말 것.
4. Apps Script에서 `shopPublishArcherGeneralAvatars()`를 1회 실행. 기존 34종을 보존하는지 검사하고 `a27`/ `a28`을 `v9/shop/catalog`에 *추가*하여 총 **36종**이 되게 함. 이미 추가돼 있으면 중복 없이 재실행 가능. 결제 ON/OFF·`shopTick` 1분 트리거·학생 잔액·수입·지출·보유권·영수증은 **변경하지 않는다**. 새 캐릭터는 등록 전 `200원 · 구매 준비 중` 상태여야 함.
5. 실험용 은행 계정으로 **한 상품만 200원 구매 테스트**. `거래내역`에서 정확히 200원 1건 출금/SHOP 입금; `퍼플킷구매기록` 1건; `퍼플킷보유` 1건; 서버 구매 완료; 인벤토리 및 대기실 이미지 확인. 이후 실제 학생에게 공개.
6. 실패한 경우 같은 상품 반복 구매하지 않고 Firebase 요청 ID/Apps Script 실행 상태/은행 영수증 대조. 문제 발생 시 `shopDisablePayments()`는 *전체 상점 신규 접수를 중단*하므로 다른 학급 상품까지 일시정지됨에 유의.

## 진단 및 회귀 테스트
- Build637 자동 테스트: `tests/shop-joseon-premium.test.mjs`에서 전체 28종 중 8종 유료 가격, 256px RGBA와 이미지 경로; `tests/shop-free-starter.test.mjs`에서 총 36 SKU, 무료 20종 유지; `tests/shop-finance-concurrency.test.mjs`에서 신규 2종 각각 200원 1회 차감·중복 방지 및 금액/분류; `tests/shop-rules-emulator.test.mjs`에서 a27~a28의 정상 구매·장착과 무권한/잘못된 ID 방지.
- 구형 `shopPublishJoseonAvatars()`는 최초 6종만 게시하도록 유지. **새로운 2종은 `shopPublishArcherGeneralAvatars()`만 실행**한다.
- 기능·보안 CI 상태와 GitHub PR/merge 정보는 실제 결과 확인 후 Notion 기록에 갱신한다.

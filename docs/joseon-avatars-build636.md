# Build 636 — 조선 전통 SD 캐릭터 6종, 각 200원

## 확정 상품
| 상품 ID | 이름 | 가격 | 이미지 |
|--|--|--:|--|
| a21 | 포졸 | 200원 | images/avatars/a21.png |
| a22 | 수문장 | 200원 | images/avatars/a22.png |
| a23 | 양반 | 200원 | images/avatars/a23.png |
| a24 | 왕 | 200원 | images/avatars/a24.png |
| a25 | 중전 | 200원 | images/avatars/a25.png |
| a26 | 궁녀 | 200원 | images/avatars/a26.png |

조선시대 복식에서 영감을 얻은 **오리지널 SD 캐릭터**로, 기존 20종에 뒤이어 추가. 각 이미지 256×256 RGBA 투명 PNG, 상점/교사·학생 대기실 공통 적용. 기존 a01~a20 무료, 레이싱 기본 탈것 30종 무료, b00 무료 및 b01~b07 배경 100원 유지. 아직 애니메이션형은 없음.

## 배포 범위 및 안전 경계
- GitHub 본 저장소: 6개의 이미지 + 신규 아바타 정의 + 상점 상품 미리보기 + 서버 200원 SKU/구매 검증 + Firebase 신규 캐릭터 ID 소유권 규칙 **소스 코드**와 회귀 테스트를 준비.
- GitHub Pages에 배포돼도 `shop.js`는 서버 카탈로그가 같은 ID를 `category=avatar`, `price=200`으로 게시하지 않으면 버튼을 `200원 · 구매 준비 중`으로 잠금.
- 은행 Apps Script 실제 원본 프로젝트, Firebase RTDB 실제 규칙, 실결제 ON/OFF·1분 트리거와 은행 원장/보유권/학생 잔액은 **GitHub 코드 병합으로 자동 변경되지 않음**.
- 이미 운영 중인 100원 배경 판매는 임의로 중단하지 않음. 하지만 새 캐릭터는 아래 수동 적용 전 구매 불가능.
- `shopGrantAllExisting_()`는 오직 기존 무료 20종 a01~a20만 지급하도록 유지. 신규 a21~a26이 자동 무료 지급되지 않음.

## 정확한 활성화 순서 (교사 직접 진행)
1. GitHub Actions에서 전체 회귀 테스트 + Firebase Rules emulator 성공을 확인. GitHub Pages에서 6개 이미지·각 200원·구매 준비 중 버튼 표시를 확인한다.
2. Firebase RTDB **현재 전체 규칙을 백업**하고 `database.rules.json` 최신 통합 버전을 게시한다. v9 요청 검사에는 `a21~a26`을 추가하고, 소유한 은행 사용자만 해당 아바타를 장착/게임방 프로필로 전파하도록 검증한다. 기존 게임/비회원 권한 삭제 금지.
3. 기존 학급은행 Apps Script `PurplekitSettlement.gs`를 백업한 다음 이 프로젝트의 최신 `bank-finance-appscript/PurplekitSettlement.gs`로 **그 파일만** 교체·저장한다. 은행 원본 `Code.gs`/`Index.html`, 은행 계좌/거래 원장은 절대 건드리지 않는다.
4. `shopVerifyBackend()` 등으로 SHOP 계정 ACTIVE, Firebase DB 접근, 구매 처리 트리거 상태를 확인한다. 기존 `shopTick`이 1분 간격으로 1개 있는지 확인하며 중복 트리거를 만들지 않는다.
5. **새 상품만 게시하기 위해** Apps Script에서 `shopPublishJoseonAvatars()`를 수동 실행한다. 기존 28종 카탈로그의 ID·이름·가격·분류를 모두 보존함을 검증한 후 6개 상품을 추가한 **총 34종**으로 원자적 갱신. 결제 enabled 플래그와 학생 잔액·원장·보유권/영수증은 변경하지 않음.
6. 실험 계정으로 신규 캐릭터 1종만 200원 구매: 잔액 200원 1회 차감, SHOP 수입 200원, `거래내역`의 `퍼플킷캐릭터구매` 1행, `퍼플킷구매기록` 영수증 1건, `퍼플킷보유` 보유권 1건, 상점 보관함·장착 및 교사/학생 대기실 표시 확인. 기존 무료 캐릭터 20종과 민트 배경 구매 기록도 유지.
7. 실패 시 반복 구매/수동 재전송 금지. `shopDisablePayments()`로 접수 중지 후 원장·영수증·Firebase 상태를 대조. 중복 결제 위험 방지.

## 테스트 인수인계
- Build636 자동 테스트는 `tests/shop-joseon-premium.test.mjs`(자산 규격·무료 20종 유지·200원 가격·은행 카탈로그 게이트), `tests/shop-finance-concurrency.test.mjs`(200원/1회, 중복 요청, 잔액 부족), Firebase emulator `tests/shop-rules-emulator.test.mjs`(본인 소유 캐릭터 장착, 타인 거부, 새 구매 ID) 포함.
- 테스트 수와 병합 SHA는 결과를 확인한 뒤 Notion에 별도 기록. 실제 콘솔과 Apps Script 서버 적용 여부는 교사가 실행한 뒤 확인하기 전까지 **미실시**로 표시.

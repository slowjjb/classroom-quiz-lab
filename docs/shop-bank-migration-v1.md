# 퍼플킷 상점 v1 — 학급은행 연동 배포 준비

> 현재 **Draft PR**입니다. 퍼플킷 운영 사이트 및 실운영 학급은행의 잔액/거래내역을 수정하지 않았으며, 결제는 기본 비활성화입니다.

## 담당 시스템
- 학급은행: 잔액, 입출금, 거래 원장
- 퍼플킷: 상품 목록, 구매 요청, 보관함, 캐릭터 장착, 실시간 상태
- 기존 학급은행 Apps Script 프로젝트: 같은 ScriptLock을 사용해 잔액 확인/구매 처리/Firebase 미러링
- 게임 성적을 학급은행 화폐로 바꾸거나 적립하지 않습니다.

## 코드
- shop.html / shop.css / js/shop.js: 상점 및 보관함 화면과 구매 요청
- js/rules-v9.js / database.rules.json: 학생 본인 요청만 생성, 잔액·보유 데이터 서버 전용
- bank-finance-appscript/PurplekitSettlement.gs: 서버 구매 워커, 1분 주기, 기본 결제 비활성화
- js/join.js / join.html: 구매한 캐릭터 장착 적용 (shop enabled 일 때만)
- tests/shop-security.test.mjs: 코드·규칙·구매 경계 테스트
- tests/shop-finance-concurrency.test.mjs: 같은 요청 재시도·장애 후 복구·동일 계정 연속 구매(잔액 부족) 모의 테스트

## 신규 시트 (shopPrepare 한 번 실행 시 생성)
- 퍼플킷보유: studentId / itemId / acquiredAt / txId
- 퍼플킷구매기록: requestKey / studentId / itemId / price / txId / createdAt
- 기존 계좌, 거래내역, 캐릭터아이템/캐릭터보유/캐릭터장착/아이템제출/캐릭터요청기록 등 모든 기존 데이터는 그대로 보존합니다.

## 결제 일관성
- 요청한 학생이 활성 STUDENT/501xx인지, 판매가가 서버 정가인지, 은행 잔액이 충분한지 서버에서 검증합니다.
- 같은 Google Sheets 배치 업데이트로 거래원장+보유+결제영수증을 원자적으로 기록합니다.
- 같은 requestKey에 대한 재처리는 기존 영수증을 확인해 **중복 차감하지 않습니다**. Firebase 미러링 실패는 재시도 가능한 상태로 남깁니다.
- **개선:** 구매 처리를 원래 은행의 Apps Script 프로젝트로 옮겨 기존 송금·임금·징수 함수와 같은 LockService.getScriptLock()을 사용합니다. 편집기 코드와 실제 운영 배포 버전의 동작을 검증하고 수동 시트 편집과 다른 결제 경로가 없는지 확인하기 전에는 실결제를 활성화하지 마세요.

## 적용 순서 (실거래 전에는 실행하지 말 것)
1. 기존 Apps Script 운영 배포와 학급은행 시트를 백업
2. **기존 학급은행 Apps Script 프로젝트**에 PurplekitSettlement.gs 새 파일 추가 (기존 Code.gs/Index.html은 그대로, 운영 배포 갱신은 하지 않음). 기존 은행 편집기 코드와 실제 웹앱 배포 버전이 다를 수 있으므로, 파일 추가만으로 웹앱을 재배포하지 마세요.
3. 기존 학급은행 프로젝트의 스크립트 속성에 Firebase 서비스 계정 EMAIL/PRIVATE_KEY를 **로컬에서만 안전하게 등록**하고 서비스(+)에서 Google Sheets API v4 추가
4. 먼저 **shopReadOnlyAudit()만 실행**해 기존 은행·상점 데이터 개수와 설정 상태를 점검합니다. 이 함수는 시트를 읽기만 하며 기록을 수정하지 않습니다.
5. 감사 결과 확인 후 shopPrepare() 수동 실행: 추가 시트와 Firebase 카탈로그 및 무료 기본 캐릭터 준비, 결제 자동 OFF, 원장 차감 없음
6. Firebase RTDB v8 현재 규칙을 백업하고 v9 규칙을 게시·권한 검사
7. shopVerifyBackend() 읽기 전용 점검, 서로 다른 학생 계정/권한/중복 구매/부족 잔액 시나리오 검증
8. 가격·기존 구매기록 정책과 동시 금융거래 보호가 확정된 후에만 명시적으로 shopEnablePayments()를 수동 실행
9. 비상 중지는 shopDisablePayments(); 기존 거래내역은 삭제하지 않음

## 가격 및 기존 유료 아이템
- v1 가격은 **임시 제안**: a01 무료, 나머지 a02~a20 200~500 학급은행 화폐. 실제 적용 전 교사 검토 필요
- 기존 퍼플킷은 20종 캐릭터가 무료였으므로 활성화 시 기존 사용자 선택권과 보유권 정책도 정해야 합니다.
- 기존 학급은행 상점에 H02 등 구매·장착 이력이 존재합니다. 신규 캐릭터 a02와 같은 상품이 아니므로 자동 이전하지 않습니다.
- Piskel 머리·옷·신발·배경, 학생 제작자 10원 보상과 교사 작품 승인은 다음 단계 개발 대상으로 유지합니다.
- 금융 전용 학급은행 Code.gs/Index.html 정리본은 별도 파일로 제공하며 실제 운영 은행의 코드를 자동 삭제하지 않았습니다.
## 2026-12-01 원본 학급은행 시트 점검 결과 (읽기 전용)
- 구 캐릭터 상품 82건, 구매·보유 기록 1건, 장착 기록 2건, 구 아바타 구매 원장 거래 1건
- 구 상점 기록은 자동 이전/환불/삭제하지 않음. 새로운 퍼플킷 캐릭터 상품은 기존 Piskel 헤어·배경과 유형이 다름
- 예전 퍼플킷 캐릭터 20종은 원래 무료 선택 가능했으므로 임시 가격(200~500원)을 학생에게 실제 청구하기 전 별도 정책 결정 필요
- 동일 학생의 여러 구매가 1회 트리거에 들어오면 `remainingByStudent`로 차감 예약을 계산해 거래원장 잔액 수식 갱신 지연에 의한 초과 지출을 방지


## Firebase v9 보안 규칙 검증 및 운영 게시 — 2026-12-02

- 별도 GitHub Actions 워크플로: [Firebase Shop Rules Emulator](https://github.com/slowjjb/classroom-quiz-lab/actions/workflows/shop-firebase-rules.yml).
- 에뮬레이터 테스트 **8개 전부 통과**: 본인 잔액·보관함·장착 조회, 타 계정 접근 거절, 잔액·보유·가격·활성화 위조 거절, 구매 비활성 요청 거절, 켰을 때 1회 요청·소유권·내용 검증, v8 로그인 접근 회귀 테스트.
- 구매가 OFF여도 **본인이 보유한 캐릭터의 장착 저장은 허용**. 기존 퍼플킷 게임의 캐릭터 제한은 `v9/shop/enabled=true`인 경우에만 새 규칙이 강제되므로 기존 게임방 사용자에게 갑작스러운 제한을 걸지 않음.
- 사용자의 실운영 Firebase 프로젝트에는 아직 게시하지 않음. GitHub 테스트는 실운영 서버를 건드리지 않는 `demo-*` 프로젝트의 로컬 Emulator로 실행했음.

### 운영 규칙 게시 절차 (반드시 백업 후)

1. [Firebase Console](https://console.firebase.google.com/) → 기존 퍼플킷 프로젝트 → **Realtime Database(실시간 데이터베이스) → 규칙**을 엽니다. Firestore 규칙이 아닙니다.
2. 현재 운영 규칙 전체를 **먼저 로컬 파일로 백업**합니다. 현재 운영 규칙과 GitHub 기준 v8 규칙에 예상치 못한 변경 사항이 없는지도 확인합니다.
3. [검증 완료한 v9 규칙 전체](https://github.com/slowjjb/classroom-quiz-lab/blob/feature/purplekit-shop-bank-ledger-v1/database.rules.json) → `Raw`에서 전체 복사 → Realtime Database 규칙 편집기에 전체 붙여넣기합니다.
4. 규칙 검사/게시를 진행합니다. 유효성 오류가 나면 **게시하지 않고** 이전 규칙을 유지합니다.
5. 게시 직후 비회원 게임방 입장, 학급은행 학생 로그인·게임방 입장, 교사 로그인·게임방 조작을 확인합니다. 오류가 발생하면 2번의 기존 규칙으로 복구합니다.
6. 이 단계에서 `v9/shop/enabled`는 반드시 `false`로 유지하고, **`shopEnablePayments()`를 실행하지 않습니다.**

기존 실제 운영 규칙이 저장소의 최신 v8 스냅샷과 완전히 일치하는지는 외부에서 직접 확인하지 못했습니다. 따라서 **기존 규칙 백업·변경 확인 없이는 전체 규칙 덮어쓰기를 해서는 안 됩니다.**


## 2026-12-02 · Build 628 기존 20종 무상 기본소유 정책 및 운영 적용 (결제 OFF)

- a01~a20은 기존 퍼플킷에서 학생들이 자유롭게 선택하던 캐릭터이므로 **20종 모두 기존 이용자 기본 보유권**으로 확정합니다. 은행 화폐 가격은 **모두 0원**입니다. 미래 새 상품/스킨만 별도 유료 정책으로 설계해야 합니다.
- GitHub Pages UI 업데이트만으로 Firebase 보유권이 지급되지는 않습니다. 보안 규칙은 학생에게 서버 기록 없는 캐릭터 장착을 허용하지 않으므로, **기존 학급은행 금융 Apps Script의 `PurplekitSettlement.gs` 파일만 Build 628 최신 소스로 교체**해야 합니다. 원래 은행 `Code.gs`, `Index.html` 및 실제 배포본을 수정하거나 재배포하지 않습니다.
- [Build 628 서버 소스](https://github.com/slowjjb/classroom-quiz-lab/blob/main/bank-finance-appscript/PurplekitSettlement.gs) (PR이 병합되기 전에는 해당 작업 브랜치 파일 참조).
- **실행 전:** Firebase `v9/shop/enabled=false`, 스크립트 속성 `PKSHOP_PAYMENTS_ENABLED`이 `true`가 아님을 확인. 아직 구입 활성화하지 않습니다.
- 기존 학급은행 Apps Script 편집기에서 새 `PurplekitSettlement.gs` 저장 후 **`shopGrantExistingAvatars()`를 딱 한 번 수동 실행**합니다. 최초 실행에서 권한 승인 화면이 나올 수 있습니다. 이 함수는 `계좌`의 활성 501xx/STUDENT만 조회하고 `퍼플킷보유` 시트의 빠진 `studentId,itemId` 조합만 `PKLEGACY-FREE`로 추가합니다. 기존 행/구 아바타 시트/거래내역/잔액은 건드리지 않습니다.
- Google Sheets 보유권 기록 후 Firebase `v9/shop/catalog`를 가격 0원의 20종으로 바꾸고 `v9/shop/owned`를 서버 권한으로 동기화합니다. 오류 시 같은 함수를 재실행해도 이미 지급된 보유권은 중복 추가하지 않습니다. **실제 완료 판정은 실행 반환 결과와 사이트 보관함 20종 표시·장착 저장 확인 후** 내려야 합니다.
- 반환값 `{students, newOwnershipRows, avatarsPerStudent:20}`의 `newOwnershipRows`는 새로 추가된 보유 레코드 수입니다. 기존 20명에게 a01만 이미 주어진 경우 예상 추가량은 380건이지만 실 데이터에 따라 달라집니다. 금전 거래 0건이 정상입니다.
- 금지: `shopEnablePayments()` 실행, Firebase 규칙 임의 덮어쓰기, 학생 비밀번호/서비스 개인키 채팅 전송, 원장/과거 캐릭터 기록 삭제.
- 메인 화면은 교사 / 학생 입장(비회원·학급은행 통합 진입) / 캐릭터 상점의 3개 카드로 배치합니다. 결제는 계속 OFF입니다.

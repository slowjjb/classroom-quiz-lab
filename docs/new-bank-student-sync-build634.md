# Build 634 — 새 학급은행 학생의 퍼플킷 잔액이 — 로 표시되는 문제

## 증상(2026-12-02 실험 계정)
- 상점 화면에 '학급은행 계정 인증 완료'가 뜨므로 Firebase 사용자 인증은 성공.
- 잔액 표시가 '—', 아래에 '은행 잔액 동기화 대기'가 표시됨.
- 상품은 100원이며 '구매 가능' 뱃지가 보여도 버튼은 '100원 · 구매 준비 중'으로 비활성.

## 코드로 확인한 직접 원인
- 잔액은 웹 브라우저가 학급은행 시트를 직접 조회하지 않음. 학생 별 Firebase v9/shop/balances/bank-501xx 미러만 구독.
- 사용자 계정 생성 자체는 Firebase 잔액 미러를 작성하지 않음.
- 기존 shopStageBackgroundCatalog()는 **상품 가격 정보만** 갱신하고 잔액 동기화를 실행하지 않음.
- 기존 shopSyncBalances_()는 shopPrepare() 또는 구매 활성화 중 shopTick()에서만 실행되므로, 나중에 만든 새 학생 계정은 명시적인 잔액 동기화가 없으면 — 가 표시될 수 있음.
- 별도로 v9/shop/enabled가 OFF인 상태는 구매 버튼 비활성의 정상적인 원인. 잔액 동기화만 성공해도 결제가 자동 활성화되지는 않음.

## 수정
- `bank-finance-appscript/PurplekitSettlement.gs` 신규 공개 함수 `shopSyncNewBankStudents()` 추가. 결제 OFF를 이중 확인한 뒤 `shopGrantAllExisting_()`로 ACTIVE/STUDENT 501xx 새 계정에 **기존 무료 캐릭터 20종만** 부족분 멱등 지급, Firebase owned와 balances 미러를 각각 갱신.
- 기존 학급은행 계좌 잔액이나 거래내역에는 쓰지 않음. 무료 아이템 지급 시 보유 시트만 부족한 행을 추가할 수 있음.
- 반환 데이터는 `{activeStudentAccounts,freeAvatarGrants,freeAvatarsPerStudent:20,paymentsEnabled:false}`. 학생별 비밀번호·잔액·개인 정보를 결과로 출력하지 않음.
- `js/shop.js`의 '구매 가능' 뱃지는 구매 OFF 때 '판매 준비 중'으로 수정. 향후 결제가 ON일 때도 잔액 미러가 없으면 구매 버튼을 잠그고 '은행 잔액 동기화 대기'라고 표시. 잔액이 100원 미만이면 '잔액 부족'.

## 실행 순서(결제는 계속 OFF)
1. 먼저 원본 은행 Apps Script 프로젝트에서 기존 `PurplekitSettlement.gs` 파일의 사본을 보관.
2. GitHub main의 [PurplekitSettlement.gs](https://github.com/slowjjb/classroom-quiz-lab/blob/main/bank-finance-appscript/PurplekitSettlement.gs) 최신 버전으로 **이 파일만** 교체하고 저장. `Code.gs`, `Index.html`, 은행 웹앱 배포는 건드리지 않음.
3. 원본 학급은행 Apps Script 편집기의 함수 선택 목록에서 `shopSyncNewBankStudents`를 선택해 **한 번 수동 실행**. 결제 OFF가 아니면 오류로 중단하며, `shopEnablePayments`는 절대 실행하지 않음.
4. 실행 로그 결과 `activeStudentAccounts`가 은행의 활성 학생 수와 비슷한지 확인, `freeAvatarsPerStudent=20`, `paymentsEnabled=false` 확인. 이미 보유한 학생은 무료 지급 중복 0건일 수 있음.
5. 실험용 학급은행 학생 계정으로 상점 강력 새로고침 후 잔액이 숫자로 표시되는지 확인. 원본 은행 잔액이 0원이라면 0원 표시가 정상이며, 100원 상품 구매는 아직 불가.
6. 여전히 '—'라면 실험용 계좌 ID가 501xx 형식인지, `계좌` 시트 G열 상태가 ACTIVE인지, H열 권한이 STUDENT인지, 서버 `CFG.SSID`가 원본 은행 시트를 가리키는지, 편집기 실행 오류가 있는지 **민감정보 없이** 점검.
7. 실제 구매는 별도 Build633 운영 절차(새 Firebase v9 규칙 게시, 은행 상품 등록, 서버 사전점검, 별도 명시적 실거래 승인)가 필요. **이번 작업으로 실제 결제는 절대 활성화하지 않음**.

## 상태 관리
- GitHub 소스 병합과 실제 원본 Apps Script 코드 설치/함수 실행은 별개.
- GitHub Pages 배포 확인 전에는 실제 사이트 반영 완료라고 안내하지 않음.
- 수정 로그를 Notion 최신 퍼플킷 개발 기록에 남겨 새 대화에서도 이 문서만으로 이어갈 수 있도록 유지.

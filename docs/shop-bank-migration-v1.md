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
2. **기존 학급은행 Apps Script 프로젝트**에 PurplekitSettlement.gs 새 파일 추가 (기존 Code.gs/Index.html은 그대로, 운영 배포 갱신은 하지 않음)
3. 기존 학급은행 프로젝트의 스크립트 속성에 Firebase 서비스 계정 EMAIL/PRIVATE_KEY를 **로컬에서만 안전하게 등록**하고 서비스(+)에서 Google Sheets API v4 추가
4. shopPrepare() 수동 실행: 추가 시트와 Firebase 카탈로그 및 무료 기본 캐릭터 준비, 결제 자동 OFF, 원장 차감 없음
5. Firebase RTDB v8 현재 규칙을 백업하고 v9 규칙을 게시·권한 검사
6. shopVerifyBackend() 읽기 전용 점검, 서로 다른 학생 계정/권한/중복 구매/부족 잔액 시나리오 검증
7. 가격·기존 구매기록 정책과 동시 금융거래 보호가 확정된 후에만 명시적으로 shopEnablePayments()를 수동 실행
8. 비상 중지는 shopDisablePayments(); 기존 거래내역은 삭제하지 않음

## 가격 및 기존 유료 아이템
- v1 가격은 **임시 제안**: a01 무료, 나머지 a02~a20 200~500 학급은행 화폐. 실제 적용 전 교사 검토 필요
- 기존 퍼플킷은 20종 캐릭터가 무료였으므로 활성화 시 기존 사용자 선택권과 보유권 정책도 정해야 합니다.
- 기존 학급은행 상점에 H02 등 구매·장착 이력이 존재합니다. 신규 캐릭터 a02와 같은 상품이 아니므로 자동 이전하지 않습니다.
- Piskel 머리·옷·신발·배경, 학생 제작자 10원 보상과 교사 작품 승인은 다음 단계 개발 대상으로 유지합니다.
- 금융 전용 학급은행 Code.gs/Index.html 정리본은 별도 파일로 제공하며 실제 운영 은행의 코드를 자동 삭제하지 않았습니다.
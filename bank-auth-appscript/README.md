# 퍼플킷 학급은행 계정 인증: 배포 안내

**현재 운영에는 미적용**: 이 브랜치는 준비 작업이며 기존 은행 운영 코드/시트/거래/미완성 캐릭터 기능은 변경하지 않습니다.

## 아키텍처
- 새 **독립형 Apps Script 프로젝트**(기존 학급은행 프로젝트를 수정하지 말 것)가 실운영 Google Sheets의 `계좌` 탭을 매 로그인마다 조회합니다.
- `501xx` + `STUDENT` + `ACTIVE`만 허용. 101xx 계좌용, TEACHER/GOV/BANK/SHOP은 거부.
- 매 로그인 시 시트의 C열 비밀번호를 다시 읽어 새 비밀번호 적용. **이미 로그인한 Firebase 세션까지 즉시 무효화되지는 않습니다.**
- Apps Script에서 서버측으로 서명한 Firebase 맞춤 토큰을 발급; 학생 UID는 `bank-50101` 등으로 고정합니다. 게임 규칙/기존 비회원은 유지합니다.
- 상점, 실제 구매, 가상화폐 차감 연동은 아직 하지 않습니다.

## 설치
1. https://script.google.com/home/projects/create 로 **새 독립형 프로젝트**를 만듭니다. 원래 은행 Apps Script를 수정하지 마세요.
2. 이 폴더의 `Code.gs` 와 `Login.html`을 새 프로젝트에 동일한 이름의 스크립트/HTML 파일로 생성합니다. 코드에 연결된 실제 시트 ID가 고정되어 있습니다.
3. Firebase 콘솔 > 프로젝트 `classroom-quiz-lab` > 프로젝트 설정 > **서비스 계정**에서 안전하게 키 JSON을 생성합니다. 이 JSON을 **채팅/GitHub/학생에게 공개하지 마세요**.
4. Apps Script **프로젝트 설정 → 스크립트 속성**에서 `FIREBASE_SERVICE_ACCOUNT_EMAIL`에 JSON의 `client_email`, `FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY`에 JSON의 `private_key`를 저장합니다. 문자열의 실제 줄바꿈 또는 `\\n` 이스케이프가 허용됩니다.
5. Apps Script **배포 > 새 배포 > 웹 앱**: 실행 사용자 **나**, 액세스 권한 **모든 사용자**. 실제 시트 읽기 권한을 소유자가 승인합니다. `/exec` URL을 복사합니다.
6. 퍼플킷 `js/bank-auth-config.js`의 `bankAuthUrl`에 위 URL을 넣습니다. 설정 전에는 학생은행 로그인 버튼을 비활성화합니다.
7. Firebase 콘솔 > **Realtime Database > 규칙**에서 기존 규칙을 백업한 다음 이 브랜치의 `database.rules.json`(v8)을 **직접 게시**합니다. GitHub에 규칙 JSON 파일을 올리기만 해서는 실제 DB 규칙이 바뀌지 않습니다.
8. 구성·테스트 후 GitHub Pull Request를 병합하여 운영 GitHub Pages에 적용합니다. 두 사이트는 기존 주소를 유지합니다.

## 학교 디벗 점검
- 비회원 게임·QR 입장·정답 제출·새로고침 계속 정상
- 501xx 학생 이름/비밀번호 로그인 성공, 동일 계정은 다른 디벗에서도 UID 동일
- 101xx 계좌용, MASTER 계정 목록 제외 및 서버 로그인 차단
- 시트 C열 비밀번호 변경 후 **신규 로그인** 이전 비밀번호 실패, 새 비밀번호 성공(숫자 앞자리 0 서식 유의)
- 같은 ID의 틀린 비밀번호 5회 → 약 15분 로그인 제한
- 기존 Firebase 로그인 세션의 즉각적 강제 만료는 **미지원**. 별도 세션 철회 설계가 필요합니다.

## 보안
- 서비스 계정 개인키는 Apps Script **스크립트 속성**에만 저장. GitHub JS 파일에 절대 넣지 않습니다.
- 은행 서버는 비밀번호·관리자 ID를 반환하지 않습니다.
- 반환 맞춤 JWT는 일시적으로 HTTPS URL fragment에 담기며 퍼플킷이 즉시 주소에서 지웁니다. 공용 기기에서는 로그아웃과 방문기록 관리가 중요합니다.
- 게임 점수/은행 잔액 연동, 실제 아이템 구매 기능은 아직 활성화되지 않았습니다.

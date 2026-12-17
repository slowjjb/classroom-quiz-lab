# 신규 캐릭터 10종 각 200원 적용

- a29: 남자 아이돌 — 200원
- a30: 여자 아이돌 — 200원
- a31: 떡볶이 장군 — 200원
- a32: 컵라면 마법사 — 200원
- a33: 오답 마왕 — 200원
- a34: 일본 장수 — 200원
- a35: 일본 병사 — 200원
- a36: 명나라 장군 — 200원
- a37: 명나라 병사 — 200원
- a38: 영국 근위병 — 200원

1. Firebase Realtime Database 규칙 백업 후 main/database.rules.json 전체 게시.
2. 기존 교실은행웹앱 PurplekitSettlement.gs 백업 후 main의 전체 파일로 교체, 저장. Code.gs, Index.html, shopTick 유지.
3. shopPublishNewAvatars() 1회 실행. 기존 46종 모두 게시돼 있으면 56종. 기존 상품 검증 후 신규만 PATCH. 결제 상태 및 기존 잔액/원장/보유권 유지.
4. 상점 Ctrl+Shift+R 후 테스트 계정으로 200원 상품 한 건 구매, 1분 정산 후 잔액/원장/영수증/보유권 및 게임방 장착 확인.
5. shopPrepare(), shopEnablePayments() 또는 초기화 함수 재실행 금지.

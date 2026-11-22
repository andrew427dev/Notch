# 단계별 인수 기록

|단계|실행 순서|통과 증거|
|---|---|---|
|0 명세|인계 복원 → 게임 수식 → 불변식 → 테스트 정답 → 화면 계약|PRD, RULE_SPEC, DATA_MODEL, ARCHITECTURE, TEST_MATRIX, DEPLOY 작성|
|1 디자인|토큰·컴포넌트 → 모바일/데스크톱 → 예외 상태 → 링크 → 읽기·시각 검수 및 수정|편집 파일 URL, 화면 ID, 클릭 경로, 텍스트/레이아웃 검수|
|2 엔진|전용 저장소 → 데이터 검증 → 게임 → 수정자 → 원장 → 버전 엔진|전용 원격과 커밋, 정답 테스트 실행 로그|
|3 앱|IndexedDB → 라운드·선수·코스 → 라이브 입력/결과 → 프리셋·백업 → PWA|생성부터 재실행까지 통합 시나리오 통과|
|4 OCR|로컬 모델·워커 → 사진 정규화 → 표 매핑 → 충돌 교정 → 원자적 반영|다중 사진 정답 fixture, 취소/교정/오프라인 시험|
|5 배포|CI → 무료 플랜 확인 → Pages 프로덕션 → 실기기 검증|CI 실행·배포 URL·설치 및 오프라인 복원 결과|
|6 확장|Spark 방/권한 → 이벤트 동기화 → 충돌 복구 → 추가 룰·통계|두 기기 결과, 쿼터 실패 복구, 통계 정답|

규칙 근거: USGA Rule 3의 스트로크와 매치 형식을 참고한다. 모임 배수·후핸디·포인트 공식과 나소 구간 옵션은 RULE_SPEC의 제품 선택값이다. https://www.usga.org/content/usga/home-page/rules-hub/topics/match-play.html

## 실행 기록 · 2026-11-22
- 0단계 문서 8종과 시나리오 T01–T29 작성. 1단계에서 룰·OCR·결과·예외 화면에 매핑했다.
- Figma 편집 파일 https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22 · 모바일 시작점 3:2, 데스크톱 시작점 3:781. 각 32개 화면, 탐색 연결 264개. Noto Sans KR 확인, 320px 모바일 텍스트 경계 점검. OCR 원본 비교와 홀 이동 컴포넌트 추가.
- 비공개 GitHub https://github.com/andrew427dev/golf-ledger · Cloudflare 대시보드에서 Workers Free ($0) 확인.
- 2단계 중간 검증: 독립 TypeScript 엔진 및 프리셋/백업 모듈. Node 테스트 18개 통과(혼합 규칙 200 라운드 포함), 엄격 TypeScript 검사 통과. 매치 컨시드와 미입력 홀의 병행 처리 및 제품 통합은 별도 검증 대상.

# Golf Ledger

골프 모임에서 한 사람이 스코어를 기록하고, 모두가 홀별 계산을 검산하는 한국어 로컬 우선 PWA. 기본 단위는 포인트(P)다. 환산 계수는 표시 전용이다. 결제, 예치, 송금 기능은 범위 밖이다.

|문서|주요 결정|
|---|---|
|[PRD](docs/PRD.md)|이용 흐름, 범위, 승인 조건|
|[RULE_SPEC](docs/RULE_SPEC.md)|계산 순서, 게임 공식, 모임 옵션|
|[DATA_MODEL](docs/DATA_MODEL.md)|버전, 스냅샷, OCR 출처, 원장|
|[ARCHITECTURE](docs/ARCHITECTURE.md)|의존성, 저장 및 재계산 경계|
|[TEST_MATRIX](docs/TEST_MATRIX.md)|손계산 정답과 검수 시나리오|
|[ROADMAP](docs/ROADMAP.md)|단계별 작업과 통과 조건|
|[DEPLOY](docs/DEPLOY.md)|무료 배포 및 복구 절차|

설계 기준일 2026-11-22. 단계 통과는 ROADMAP의 증거로 확인한다. 테스트 표의 정답은 명세 예시이며 실행 결과는 별도로 기록한다.

## 실행
Node 22.13 이상에서 `npm ci`, `npm run dev`로 개발 서버를 연다. `npm test`는 독립 계산·기록 검증, `npm run build`는 타입 검사와 정적 번들·버전 캐시 생성이다. 프로덕션 빌드에서 `npx playwright install chromium webkit` 후 `npm run e2e`를 실행한다.

[모바일 디자인](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=3-2) · [데스크톱 디자인](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=3-781)

기기 저장소를 지우기 전에 기록 및 백업에서 JSON을 내려받는다. 사진은 기기에서 처리하며 서버에 전송하지 않는다. 글자가 겹치거나 표에 그림자가 있는 사진은 제안이 틀릴 수 있다. 사진마다 전·후반, 선수 행, 영역을 확인하고 필요한 셀만 선택한다.

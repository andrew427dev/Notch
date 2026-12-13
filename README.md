# Notch · 노치

**[Notch 웹앱 바로 열기 ↗](https://notch-ave.pages.dev/)**

이전 화면이 계속 보이면 편집 중인 내용을 저장하고 온라인에서 앱을 다시 연 뒤 **설치·도움말**에서 0.4.3을 확인하세요. 사이트 데이터를 지우면 기록도 사라질 수 있습니다.

업데이트 후 홈이 열리지 않으면 기록을 저장한 브라우저에서 새 탭으로 [기록 백업 바로 열기](https://notch-ave.pages.dev/#/backup)를 열어 **백업 내려받기**를 선택하세요. 작성 중인 점수나 사진이 열린 탭은 먼저 저장하세요. [버전 복구 안내](docs/qa/rollback-recovery.md)

Cloudflare 프로젝트 `notch`의 production 주소다. 이전 기록은 [직전 주소](https://notch.golf-ledger-498.pages.dev/) 또는 [최초 주소](https://golf-ledger-498.pages.dev/)에 남는다. 실제 사용하던 주소에서 JSON 백업을 내려받아 새 주소에서 복원한다. [주소 변경·기록 이전 안내](docs/qa/notch-address-20261128.md)를 참고한다.

한 사람이 스코어를 기록하면 홀별 내역과 개인별 순액을 함께 확인할 수 있는 골프 모임용 웹앱입니다. 기록은 사용 중인 브라우저에 저장됩니다. 결제나 송금 기능은 없습니다.

## 간편 경기 시작하기

[0.4.1 변경 사항과 확인 절차](docs/qa/stability-041.md)에서 금액 정정과 기록 보관 방법을 확인할 수 있습니다. [0.4.2 점검 절차](docs/qa/stability-042.md)는 다른 탭에서 바뀐 금액, 백업 병합, 정산 대기와 사진 교정을 다룹니다. [0.4.3 검증 기준](docs/qa/stability-043.md)에서 정정본 선택, 사진 행 지정과 이전 버전 복귀 절차를 확인하세요.

1. **간편 정산**에서 인원과 홀 수를 선택합니다. 기본 4인 18홀 기준으로 1타당 1,000원, 버디와 니어리스트 보너스는 각각 5,000원, 경기 후 핸디캡은 1타당 500원입니다. 금액을 0으로 설정하면 해당 항목을 끌 수 있습니다.
2. 홀의 파를 고르고 파와 다른 선수만 타수를 바꿉니다. 기본 E는 저장할 때 파로 기록됩니다. 파3 니어리스트는 없거나 한 명입니다. 아직 모르는 점수는 ‘미입력으로 넘기기’를 사용하세요.
3. 마지막 홀을 저장하면 개인별 순액이 먼저 나옵니다. ‘경기 후 핸디캡 적용’을 누르면 각 상대와의 총타 차이에 따른 조정액과 적용 후 순액을 비교할 수 있습니다.

기존 포인트 게임, 직접 만든 규칙과 프리셋은 **고급 설정**에서 사용합니다. [간편 정산 예시와 기록 복구](docs/qa/quick-round-040.md) · [운영 명세](docs/releases/v022-notch-043.json) · [운영 검증](docs/qa/release-0.4.3.md) · [0.4.3 정식 릴리스](https://github.com/andrew427dev/Notch/releases/tag/v022-notch-043)

|문서|주요 결정|
|---|---|
|[PRD](docs/PRD.md)|이용 흐름, 범위, 승인 조건|
|[RULE_SPEC](docs/RULE_SPEC.md)|계산 순서, 게임 공식, 모임 옵션|
|[DATA_MODEL](docs/DATA_MODEL.md)|버전, 스냅샷, OCR 출처, 원장|
|[ARCHITECTURE](docs/ARCHITECTURE.md)|의존성, 저장 및 재계산 경계|
|[TEST_MATRIX](docs/TEST_MATRIX.md)|손계산 정답과 검수 시나리오|
|[ROADMAP](docs/ROADMAP.md)|단계별 작업과 통과 조건|
|[DEPLOY](docs/DEPLOY.md)|무료 배포 및 복구 절차|

## 이전 릴리스

0.3.0의 계산 엔진은 2.1.1입니다. 최신 저장소를 읽어 백업하고, 코스 변경 중 타수 초안과 특수 이름을 포함한 초안을 보존합니다. 백업 파일명에는 기기의 현지 날짜를 사용합니다. [릴리스 명세](docs/releases/v020-notch-030.json) · [개발 현황](docs/PROJECT_STATUS.md) · [Figma 화면](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=72-223)

[12월 10일 전면 재검토](docs/qa/full-review-20261210.md) 후 0.3.0 후보에 입력 위치 유지, 이전 구성 재사용, 결과 공유, 사진 보호·영역 편집, 기록 검색과 백업 변경 표시를 반영했습니다. [최종 후보 CI](https://github.com/andrew427dev/Notch/actions/runs/48579111480)에서 단위·통합 137/137, 브라우저 242/242, 구버전 복구 2/2를 통과했고 [PR #26](https://github.com/andrew427dev/Notch/pull/26)을 병합했습니다. 같은 소스의 [업데이트·강제 종료·규모 검증](https://github.com/andrew427dev/Notch/actions/runs/48579111688)도 통과했습니다. 검증한 같은 ZIP의 0.3.0 운영 배포와 [두 주소 HTTP 근거](docs/qa/evidence/v020-http-root-20261211.json)에서 자산·헤더·캐시 일치를 확인했습니다. [공개 재검증2](https://github.com/andrew427dev/Notch/actions/runs/48584142446/attempts/2)에서 372/372와 HTTP·메뉴·양 브라우저 오프라인·정식 주소 오프라인 점수·독립 JSON 복원도 통과했습니다. [후속 구현·검증 현황](docs/qa/followup-implementation-20261210.md). 실기기 검증은 마지막 단계로 둡니다.

후보 원본 3파일의 초안 보관에 이어 [v020 정식 릴리스](https://github.com/andrew427dev/Notch/releases/tag/v020-notch-030)를 발행했다. 운영 완료 근거를 포함한 최종 6파일을 다시 내려받아 SHA256이 모두 일치함을 확인했다. [후보 원본과 검증 범위](docs/qa/candidate-0.3.0.md). [최종 보관 대조](docs/qa/evidence/v020-archive-verification.json).

이전 운영 0.2.8 배포 소스의 단위·통합 104개, 브라우저 182개, 롤백 복원 2개 검사를 통과했습니다. 두 운영 주소의 공개 회귀 264개와 오프라인·독립 JSON 복원 검사도 통과했습니다. [수정·검증 기록](docs/qa/data-preservation-20261203.md)

## 1차 확정 디자인

버디 심볼과 화이트·인디고 배색을 확정했다. 홈과 내부 9개 화면을 배포했다. 현재 검증 범위와 남은 항목은 [프로젝트 현황](docs/PROJECT_STATUS.md)에서 확인한다. [필드·스크린 비교 보드](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=52-1117) · [브랜드 명세](docs/BRAND.md) · [화면별 설계](docs/UI_UX_V3.md)

## 실행
Node 22.13 이상에서 `npm ci`, `npm run dev`로 개발 서버를 연다. `npm test`는 독립 계산·기록 검증, `npm run build`는 타입 검사와 정적 번들·버전 캐시 생성이다. 프로덕션 빌드에서 `npx playwright install chromium webkit` 후 `npm run e2e`를 실행한다.

[모바일 홈](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=29-890) · [데스크톱 홈](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=32-952)

기기 저장소를 지우기 전에 기록 및 백업에서 JSON을 내려받는다. 사진은 기기에서 처리하며 서버에 전송하지 않는다. 글자가 겹치거나 표에 그림자가 있는 사진은 제안이 틀릴 수 있다. 사진마다 전·후반, 선수 행, 영역을 확인하고 필요한 셀만 선택한다.

## 필드와 스크린 라운드
새 라운드에서 필드 또는 스크린을 고른 뒤 2–8명을 등록한다. 같은 게임과 프리셋을 두 환경에서 공유한다. 입력 화면에서 총타·네트·파 대비 표기를 바꿀 수 있다. 스크린 보조 기록은 기기가 표시한 타수와 별도로 보관한다.
개인 스크린 카드는 18홀 라운드에서 사진을 추가하고 카드의 선수를 지정한다. 두 구간의 Par와 Score를 읽어 총타로 변환한다. 원본과 홀 파가 다르면 선택한 값을 적용하기 전에 파 변경도 확인한다. 새 프리셋의 설명과 예시는 현재 설정으로 다시 계산한다. 최종 후핸디와 선수 전체 한도는 고급 설정에서 지정한다.

[2차 감사 및 검증 상태](docs/V2_AUDIT.md) · [확정 시안](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=52-1117) · [운영 서비스](https://notch-ave.pages.dev/)

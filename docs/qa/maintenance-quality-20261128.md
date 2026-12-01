# 개발 재개 및 CI 유지보수 검증 — 2026-11-28 KST

## 범위와 보존

개발 전용 인계문 version 1, 489줄을 다시 읽었다. 기존 작업본과 범위 밖 문서 파일은 보존했다. 이번 변경은 CI·배포 검증 도구·제품 QA 문서에 한정한다. 앱 런타임, 계산 엔진, IndexedDB 이름·스키마, 사용자 기록, 기존 공개 사이트는 변경하지 않는다.

- 원격 기준 main: `c9f417a2ddb99314734726da42c5c4d51bbcc4de`. PR #1·#2 병합 확인, 이 작업 시작 시 열린 PR 없음.
- 이전 `repo/`: `course-final/20261128`, HEAD `cd7f4455e86ae6b54cbd888a508a7fea8321591a`. 추적 파일16개 변경과 미추적 자료를 발견했고 수정하지 않았다.
- 새 로컬 작업본: `notch-dev`, `maintenance/quality-20261128`. 원격 Git 객체와 파일109개를 해시로 대조한 동일 기준에서 시작했다. 이전 작업본의 미커밋 diff를 중복 반영하지 않았다.
- 이 세션에서 진행 중인 앱 빌드·배포·업로드는 없었다. 이전 문서 렌더 프로세스는 종료됐다. 시스템 전체 프로세스 열람은 환경이 거부했으며 모든 사용자 프로세스를 확인했다고 주장하지 않는다.

## 변경과 이유

1. 공개 자산 검사를 `scripts/verify-published-assets.mjs`로 분리했다. Node22 이상에서 브라우저 설치 없이 최신 릴리스 JSON의 origin·SHA-256·MIME·보안 헤더·캐시 버전을 검사한다. 같은 origin은 한 번만 검사한다. Cloudflare의 index.html은 `/`로 요청하며 다른 리다이렉트는 오류다. 빈/불완전 명세와 배포 설정 파일의 HTTP 자산 혼입을 거부한다.
2. CLI는 성공 또는 미검증 결과 JSON을 남기고 실패 시 exit 1이다. HTTP 검사는 UI·서비스워커 설치·오프라인·실물 설치 성공을 의미하지 않는다. 공개 workflow는 HTTP 검사를 먼저 하고 기존 메뉴·재방문·오프라인·44개 기능 회귀를 계속 실행한다.
3. 일반 CI와 공개 QA 기본 runner를 `ubuntu-24.04`로 준비하고 `playwright install --with-deps`를 적용했다. iOS Simulator는 `macos-15`에 유지한다. 수동 실행에는 macOS 비교 옵션을 남긴다. Linux에서 실제 실행하기 전이므로 플랫폼 전환 완료로 판정하지 않는다.
4. 일반 CI는 문서만 바뀌거나 별도 공개/iOS 시험만 바뀐 경우 실행을 줄인다. 공개·iOS 자동 실행은 main에 한정하고 같은 ref의 오래된 실행은 취소한다. 일반 앱 PR 및 main 회귀는 유지한다. main 보호 비활성·ruleset 없음은 이번 GitHub 조회로 확인했으며 설정을 변경하지 않았다. 나중에 필수 상태 검사를 도입하면 경로 필터 때문에 대기 상태가 남는지 재검토해야 한다.
5. 실제 기기·사진 QA 절차를 [체크리스트](device-photo-checklist.md)에 정리했다. 관찰값·OCR 정확도·실제 참여를 생성하지 않았다.

## 이번 실행 결과

| 항목 | 소스·환경 | 결과 |
|---|---|---|
| 기존 단위·통합 | c9f417a, 로컬 Node22.23.2 | 48/48 통과 |
| 유지보수 회귀 | 이번 브랜치, 기존48 + 자산 검증5 | 53/53 통과 |
| 자산 검증 정답 시험 | 통제한 HTTP 응답; 중복 origin·변조 JS·MIME·헤더·SW·404·DNS·잘못된 명세 | 통과. 실제 공개 서버 결과가 아님 |
| TypeScript | 기존 앱 소스 `tsc --noEmit` | 통과 |
| 일반 npm build | 공유 읽기 전용 의존성의 Vite 임시 파일 | 권한 거부; 앱 컴파일 결함으로 판정하지 않음 |
| 허용 위치의 빌드 | 같은 설정을 Vite `--configLoader native`로 로드 후 캐시 생성 | 통과; 보관 ZIP의11개 파일과 바이트 동일, HTTP 자산10개 해시 일치 |
| YAML·인라인 JS | 세 workflow YAML 파싱, 공개 workflow 인라인 JS 구문 검사 | 통과. GitHub runner 실행 검증은 아님 |
| 로컬 브라우저 실행 | preview 서버127.0.0.1:4173 | listen EPERM. 브라우저 회귀 미실행 |
| 새 운영 URL HTTP | 새 검사 스크립트, notch-ave | ENOTFOUND. 자산·헤더·캐시 검증 미실행 |
| 새 운영 URL UI·오프라인44건 | 연결된 격리 브라우저 미제공, Actions 한도 제한 | 미실행 |
| Linux runner·iOS Simulator | Actions 복구 전 | 미실행 |
| 실물 기기·실제 사진 | 실제 실행 자료 미확보 | 미실행 |

추가 시험 파일의 초기 구문 오류는 로컬 검사에서 발견해 수정했다. 53/53은 수정 후 최종 실행 결과다. 테스트 개수 증가는 배포 검증 도구5건이며 골프 룰이나 공개 기능 검증 건수의 증가가 아니다.

## 운영 배포 식별 — 재배포하지 않음

- URL: https://notch-ave.pages.dev/
- 앱0.2.0 / 엔진2.1.0; 실제 배포 소스 `c0012746e6f48d5091a0684c133cee064181b913`.
- 배포 ID `8a510a76-8f82-4085-a489-6706f0686855`.
- 업로드 ZIP SHA-256 `f61d5b46a5a37087502da952016251efcd584cf3c6f52ad25428bb3b9799f717`.
- 캐시 `golf-ledger-ca617a15df9f4222`.
- 위 식별값은 기존 릴리스와 보관 산출물 기준이다. 이번에는 Cloudflare 관리 화면·공개 응답을 새로 검증하지 못했다. 동일 파일 재빌드를 이유로 중복 배포하지 않았다.
- 과거48/92 및 기존 두 origin의88건 통과는 [기존 배포 기록](ux-published-20261128.md)의 결과다. 새 origin의 통과 결과로 전환하지 않는다.

## 병합 전 남은 실행

이 브랜치는 Linux 실제 실행 전 검토용이다. Actions 한도 복구는 사용자 확인상12/1이며 정확한 시각은 미확인이다. 자동 실행·알림을 등록하지 않았다.

1. 현재 main의 `Verify published Pages assets`로 새 origin44건·자산·헤더·오프라인을 우선 확인한다.
2. 이 브랜치의 일반 CI를 Ubuntu에서 실행해 전체 단위·타입·빌드·92개 브라우저 회귀를 확인한다. 공개 QA도 브랜치 수동 실행으로 비교한다. 실패 시 플랫폼·제품·시험 원인을 구별한다.
3. iOS Simulator를 실행하고 실물 iPhone/Android의 설치·오프라인은 별도로 확인한다.
4. 통과 로그·산출물과 함께 이 브랜치를 병합한다. workflow 변경 자체는 앱 재배포를 요구하지 않는다. 새 앱 변경이 생기면 별도 검증 소스·빌드·ZIP·공개 해시를 기록한다.

무료 한도 복구 전에도 읽기·로컬 검증은 가능하다. runner 변경으로 이미 소진된 한도가 복구되지는 않으며, 결제·공개 범위·self-hosted runner 설정을 바꾸지 않았다.

공식 구성 근거: [Playwright CI](https://playwright.dev/docs/ci), [GitHub workflow 구문](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax). 문서의 Linux 지원은 이 저장소에서의 통과 근거를 대체하지 않는다.

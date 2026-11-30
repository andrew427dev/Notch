# Notch 무료 배포·검증 절차

## 현재 운영과 비용

Cloudflare Pages 정적 Direct Upload, 프로젝트 notch, https://notch-ave.pages.dev/ . 운영 앱0.2.0 / 엔진2.1.0이며 개발 후보 앱0.2.3은 미배포 상태다. notch-legacy는 기존 기록 내보내기용으로 보존한다.

새 유료 API, 결제 연결·한도 상향·저장소 공개 전환·한도 우회용 자체 러너는 추가하지 않는다. Actions 제한 중에도 로컬 시험/문서/검토를 수행하되 실행하지 않은 검증은 보류한다. 무료 할당량은 실제 계정과 공식 정책을 배포 직전에 확인한다. 이 문서는 계정의 남은 무료량을 보증하지 않는다. [Cloudflare 제한](https://developers.cloudflare.com/pages/platform/limits/) · [GitHub Actions 비용](https://docs.github.com/en/billing/concepts/product-billing/github-actions)

현재 앱에는 서버 Functions·유료 AI·OCR 언어팩/WASM 다운로드·Firebase 동기화 의존성이 없다. 자체 숫자 OCR 워커를 정적 자산에 포함한다.

## 빌드·검증·포장

1. 리뷰할 소스를 고정하고 `npm ci --no-audit --no-fund`, `npm test`, `node scripts/check-config.mjs`를 실행한다. `node scripts/audit-dependencies.mjs`는 high/critical이면 실패, 조회 오류·시간 초과면 미검증으로 실패한다. 실패를 무시해 포장 단계로 진행하지 않는다.
2. `npm run build`로 타입 검사·번들·캐시를 생성한다. 소스 SHA/파일 지문/dirty 상태와 실제 dist 해시를 `.notch-build.json`에 기록한다. 로컬 의존성 디렉터리가 읽기 전용인 경우 `npm run build -- --configLoader native`로 Vite 임시 파일 생성 없이 동일 과정을 실행할 수 있다.
3. Playwright Chromium/WebKit을 설치한 허용 환경에서 `npm run e2e`를 실행한다. 시나리오 수집 `--list`는 실행 증거가 아니다. 실제 브라우저를 띄우지 못하면 미검증이다.
4. 통과한 **같은 빌드**에 `node scripts/package-release.mjs <새 출력 디렉터리>`를 실행한다. 빌드 후 소스/HEAD/상태/dist가 달라졌거나 빌드 근거가 없으면 실패한다. `_headers` 포함 파일당 25MiB·총20,000개는 프로젝트 포장 방어선이며 서비스 잔여량 확인을 대신하지 않는다.
5. 결과는 `notch-pages.zip`과 외부 `build-manifest.json`이다. manifest에는 빌드 소스·입력 지문·Node/npm/OS·lock 해시·ZIP 해시·공개 자산/설정 파일 해시·캐시 버전이 있다. 포장 자체는 시험 통과를 의미하지 않으므로 validation은 pending으로 시작한다. 미커밋 빌드는 working-tree라고 명시하며 production 발행에는 committed 소스의 재빌드·검증을 사용한다.

CI도 이 순서로 실행한다. advisory 단계의 continue-on-error는 다른 시험의 실행을 위한 것이며, 마지막 gate가 미완료/고위험 검사 시 포장을 차단한다. 일반·공개 runner는 Ubuntu24.04, 수동 macOS 비교 옵션, iOS Simulator만 macOS다. Linux 실제 실행은 아직 미검증이다. 경량 check-config는 workflow YAML/shell/JS·선택 릴리스 스키마·테스트 수집을 검사하며 Swift 컴파일/앱 동작을 대신하지 않는다.

## 발행과 검증

1. 통과 소스와 빌드 manifest를 대조한다. GitHub artifact 바깥 ZIP을 먼저 풀어 **안쪽 notch-pages.zip**을 확인한다. Cloudflare notch Production에 업로드하는 것은 앱 파일만 든 이 ZIP이다. 재빌드한 다른 ZIP으로 바꾸지 않는다.
2. 실제 배포 ID·고정 appUrl·deployment URL·소스·앱/엔진 버전·ZIP 해시·자산·보안 헤더·검증 실행 링크를 새 `docs/releases/vNNN-name.json`에 기록한다. 후보 manifest를 배포 릴리스로 복사해 완료 표시하지 않는다. `_headers`는 업로드에 포함하되 HTTP 자산 목록에서 제외한다.
3. 릴리스 선택은 모든 단계가 `scripts/release.mjs`를 공유한다. 숫자 최대 v번호를 선택하고 동률은 거부한다. 명시 선택은 `NOTCH_RELEASE_MANIFEST=docs/releases/vNNN-name.json`. 선택된 파일 하나를 HTTP·브라우저·오프라인·기능 검사에 공통 전달한다.
4. `node scripts/verify-published-assets.mjs published-http.json`으로 HTTPS 상태·정확한 MIME·SHA-256·보안 헤더·캐시 버전·HTML/SW/manifest/CSS 참조 누락을 확인한다. 이 검사는 UI·오프라인·설치 검증을 대신하지 않는다.
5. `npx --no-install playwright test --config=playwright.published.config.ts`와 공개 workflow의 별도 오프라인 검사를 실행한다. 새 origin 결과는 이전 주소와 분리한다. iOS/Android 설치는 실물 기록도 별도로 남긴다.
6. 이전 배포로 롤백할 수 있도록 운영 ZIP·manifest·검증 요약·릴리스 JSON을 함께 보존한다. 무료 보관량과 권한 확인 후 검증된 ZIP을 private GitHub Release 자산 등 장기 보관 위치에 올리고 다시 내려받아 해시를 확인한다. **현재 이 장기 보존 작업은 미수행**이며 Actions ZIP의 2일 보존만으로 장기 롤백을 보장하지 않는다.

## 데이터·업데이트

origin 변경은 자동 데이터 이동이 아니다. 실제 사용자 기록은 기존 주소에서 미저장 점수와 사진 교정을 먼저 저장한 뒤 JSON 백업→새 주소 복원을 수행한다. 사진 원본과 초안은 백업에 없다. 기존 사이트 데이터·열린 입력·설치본을 테스트용으로 지우거나 강제 새로고침하지 않는다. 모든 QA는 별도 프로필·합성 데이터로 수행한다. 기존 golf-ledger IndexedDB 이름·schema 1과 과거 엔진을 유지한다.

## 검증된 배포 이력

아래는 각 배포 당시 증거이며 현재 후보의 시험 결과와 구분한다.

## 현재 주소 · 2026-11-28 · Notch 이름 정리

운영 프로젝트는 **`notch`**, production·사용자 주소는 **https://notch-ave.pages.dev/** 이다. `notch.pages.dev` 대신 Cloudflare가 중복 방지 접미사 `ave`를 배정했다. 기존 `golf-ledger` 프로젝트는 `notch-legacy`로 이름만 바꿨으며 기존 두 주소·배포·저장 영역은 그대로 유지했다. 프로젝트 이름 변경은 hostname을 바꾸지 않는다.

v014의 검증된 ZIP을 변경 없이 새 production에 업로드했다. 소스 `c001274`, 배포 ID `8a510a76-8f82-4085-a489-6706f0686855`, 앱0.2.0. [v015 주소 릴리스](releases/v015-notch-address.json) · [이전 안내와 검증](qa/notch-address-20261128.md). 신규 origin 검증 결과는 해당 문서에서 별도로 기록한다. 기존 v014 결과를 새 origin의 실행 결과로 간주하지 않는다.

기존 origin의 기록은 자동 이동하지 않는다. 사용하던 기존 주소에서 미저장 입력·사진 교정을 저장/적용하고 JSON을 내보낸 뒤, 새 주소의 복원 미리보기에서 병합 결과를 확인한다. 사진 원본·작성 중 초안은 JSON에 포함되지 않는다. 두 주소 사이 자동 리다이렉트나 사이트 데이터 삭제를 하지 않는다. 설치 PWA도 새 주소에서 다시 설치하고 데이터 확인 뒤 이전 아이콘을 정리한다.

## 직전 공개 버전 · 2026-11-28 · UX·복구 보강

최종 앱 소스 `c001274`의 [통과한 CI 빌드](https://github.com/andrew427dev/Notch/actions/runs/46109440096)를 Production과 Preview notch에 동일 Direct Upload했다. 앱0.2.0, 계산 엔진2.1.0, 캐시 `golf-ledger-ca617a15df9f4222`. [릴리스·자산 해시](releases/v014-ux-recovery.json) · [공개 배포 검증 상세](qa/ux-published-20261128.md) · [공개 검증 실행](https://github.com/andrew427dev/Notch/actions/runs/46110324746).

- Production: `e15295b2-f2c5-4c9c-a96c-f772d019d44a`.
- Preview notch: `3c87f0c5-02a1-4054-ac7e-9930914e58a0`.
- 동일 원본 ZIP과 각 파일 해시를 대조한다. 두 기존 origin·IndexedDB 스키마1을 유지한다.
- 열린 타수·사진 교정은 먼저 저장/적용한 뒤 재실행 또는 새로고침한다. 앱이 열린 편집을 강제 재로드하지 않는다.

## 직전 공개 버전 · 2026-11-28 · 기본 E·보안 보강

[main 병합 빌드 6880119](https://github.com/andrew427dev/Notch/actions/runs/46044944210)를 기존 Production과 Preview notch에 동일하게 Direct Upload했다. 두 origin과 기존 IndexedDB 저장 영역을 유지했다. [릴리스·자산 해시](releases/v013-default-par-security.json) · [공개 배포 검증 상세](qa/published-release-20261128.md) · [공개 검증 실행](https://github.com/andrew427dev/Notch/actions/runs/46099283421).

현재 캐시 버전은 `golf-ledger-2f5ea950a2c9b4c5`이다. 기본 상대타 E, 현재 홀 파 확정, 계산 엔진2.1, 백업 검증·사진 교정·통계 수정과 CSP 등 응답 헤더가 포함된다. `_headers`는 업로드에 포함하되 서비스 워커 캐시/HTTP 자산 해시 목록에서 제외한다. 두 주소의 자산·헤더·캐시·오프라인과 공개 기능 시험을 별도로 확인한다.

- Production 배포: `84f67a46-27a1-4bc3-bb0f-1b52679e18da`.
- Preview notch 배포: `f599fd85-af5d-4110-ac6f-d21abc6a382a`.
- 과거 엔진 기록은 원래 계산기를 유지한다. 새 버전에서 과거 오류 조합을 자동 재계산하지 않는다.

## 이전 공개 버전 · 2026-11-22 · 화이트·인디고

[Notch 웹앱](https://notch.golf-ledger-498.pages.dev/)과 [기존 주소](https://golf-ledger-498.pages.dev/)에서 사진 교정·결과 장부의 메뉴 목적지를 바로 연다. [소스 4b6070a](https://github.com/andrew427dev/Notch/commit/4b6070a96a14d77e9b3bccfb0501c255d99f730e) · [전체 브라우저 시험](https://github.com/andrew427dev/Notch/actions/runs/45032054173) · [공개 자산 해시](releases/v011-task-navigation.json) · [v012 열린 탭 캐시 갱신](releases/v012-navigation-update.json) · [업데이트 회귀 시험](https://github.com/andrew427dev/Notch/actions/runs/45032736258) · [v010 내부 9개 화면](releases/v010-screen-qa.json) · [프로젝트 현황](PROJECT_STATUS.md)

이전 버건디 배포는 [v005-birdie](releases/v005-birdie.json)에 기록했다. 기존 주소(https://golf-ledger-498.pages.dev/)를 사용하던 기기는 해당 주소에 기록을 보관한다. 새 고정 주소(https://notch.golf-ledger-498.pages.dev/)는 별도 보관함을 사용한다. 기록을 옮길 때는 기존 주소에서 백업한 JSON을 새 주소에서 복원한다. 기존 사이트 데이터를 삭제하면 로컬 기록을 잃을 수 있다.


[그 이전 배포와 iOS Simulator 기록](https://github.com/andrew427dev/Notch/blob/f5618dfed809925acbf802b4775af17df6cabcd9/docs/DEPLOY.md)은 원문으로 보존한다.

## 2026-11-29 UI/UX 0.2.2 개발 후보

[24항목 구현·Figma 대응·직접 검증·미실행 범위](qa/ux-improvements-20261129.md)에 당시 후보의 변경을 기록했다. 당시 운영은 앱0.2.0이었다. 계산 엔진2.1.0·IndexedDB golf-ledger·기존 백업 schema1·확정 장부는 유지한다. 자동 E2E112개 수집은 통과가 아니며 실제 기기·운영 주소 회귀를 대신하지 않는다.
로컬 공유 의존성의 Vite 설정 임시파일 권한 제한에는 `npm run build -- --configLoader native`를 사용한다. Playwright preview도 native 설정 로더를 사용하며 `NOTCH_TEST_PORT`로 별도 포트를 지정할 수 있다. 이는 브라우저 실행 권한이나 Actions 한도를 해제하지 않는다.

## 2026-12-01 후보 검증

운영 소스와 후보 버전, 보존 조건 및 실제 시험 범위는 [0.2.3 수정 기록](qa/reliability-fixes-20261201.md)을 따른다. 운영 0.2.0 검증에는 해당 버전의 테스트를 사용한다.

# Notch 무료 배포·검증 절차

## 현재 운영과 비용

Cloudflare Pages `notch`에 0.4.3을 배포했다. [정식 주소](https://notch-ave.pages.dev/) · [고정 주소](https://ed4665a6.notch-ave.pages.dev/) · [v022 명세](releases/v022-notch-043.json) · [배포 검증과 복구](qa/release-0.4.3.md)

[후보](https://github.com/andrew427dev/Notch/actions/runs/49105904065/attempts/1)의 ZIP을 [미리보기](https://e8ec92ad.notch-ave.pages.dev/)에서 확인한 후 같은 파일을 운영에 올렸다. 배포 ZIP SHA-256은 `b606dbb143dee75d47ae1ba62004c98fe18e7f63232b1badeb0dd08f940e5c98`다. 이전 운영 버전은 0.4.0이다. 간편 quick-1.0과 고급 2.1.1, 데이터베이스 스키마 1을 유지한다.

[v022 정식 릴리스](https://github.com/andrew427dev/Notch/releases/tag/v022-notch-043) · [운영 회귀 검사](https://github.com/andrew427dev/Notch/actions/runs/49116519280) · [설치 시험](qa/evidence/v022-mobile-checks.json) · [재다운로드 검증](qa/evidence/v022-archive-verification.json)

### 0.4.0 배포 이력

Cloudflare Pages 프로젝트 `notch`에 0.4.0을 배포했다. [정식 주소](https://notch-ave.pages.dev/) · [고정 주소](https://0b0572be.notch-ave.pages.dev/) · [v021 명세](releases/v021-notch-040.json)

[후보 빌드](https://github.com/andrew427dev/Notch/actions/runs/48993381297)의 artifact 16625713427에서 꺼낸 `notch-pages.zip`을 [미리보기](https://69a1cbbd.notch-ave.pages.dev/)와 운영에 동일하게 사용했다. 원본 ZIP의 SHA256은 `f64439411d7fa30eb4fc8395ff5c4618fb80435e79a20d611feccc51c5b03746`이다. 서비스 워커 캐시는 `golf-ledger-dc5a285d7df2b671`이다.

기존 포인트 장부는 2.1.1 계열, 새 간편 장부는 quick-1.0으로 계산한다. 이전 0.3.0은 간편 장부를 읽지 못하므로 문제가 생기면 [백업과 호환 버전 복구 절차](qa/quick-round-040.md)를 따른다.

[0.4.0 운영 검증과 보관 결과](qa/release-0.4.0.md) · [정식 릴리스](https://github.com/andrew427dev/Notch/releases/tag/v021-notch-040)

### 과거 배포 이력

Cloudflare Pages 프로젝트 `notch`의 0.4.0 이전 운영 버전은 0.3.0, 계산 엔진은 2.1.1이다. 배포 ID `be8af3c0-3264-412f-9452-c2b1ee32f865`, ZIP 해시 및 공개 파일 해시는 [v020 릴리스 명세](releases/v020-notch-030.json)에 기록했고 [PR #28](https://github.com/andrew427dev/Notch/pull/28) / `e95a65c`로 병합했다. [운영 앱](https://notch-ave.pages.dev/) · [고정 주소](https://be8af3c0.notch-ave.pages.dev/) · [통과한 공개 재검증2](https://github.com/andrew427dev/Notch/actions/runs/48584142446/attempts/2)

이전 0.2.8은 12월 3일 `ee55392`의 단위·통합 104/104, 브라우저 182/182, 롤백 복원 2/2를 통과한 CI ZIP을 Direct Upload했다. 공개 두 주소의 HTTP 자산·헤더·캐시, 264/264 회귀, 오프라인 재실행·점수 저장·독립 JSON 복원을 통과했다. 이전 v018의 복구용 파일은 [0.2.7 릴리스 초안](https://github.com/andrew427dev/Notch/releases/tag/untagged-4796f2cbb53c11377cbf)에 보관돼 있다.

v019의 배포 ZIP·빌드 명세·릴리스 명세·HTTP 결과·CI 요약 5개를 GitHub 릴리스에 보관하고 재다운로드한 각 파일의 SHA-256이 원본과 일치함을 확인했다. [v019 보관본](https://github.com/andrew427dev/Notch/releases/tag/v019-notch-028) · [공개 검증](https://github.com/andrew427dev/Notch/actions/runs/47036265579/job/144013119546)

2026년 12월 10일 사용자 요청으로 `andrew427dev/Notch`를 Public으로 전환했다. GitHub 설정 화면과 API의 `visibility: public`을 모두 확인했다. 공개 저장소의 표준 GitHub-hosted 러너 실행 시간은 무료이며, 현재 워크플로의 `ubuntu-24.04`와 `macos-15`가 해당한다. 동시 실행·개별 작업 시간·저장 공간 등의 서비스 제한까지 없어지는 것은 아니다. [표준 러너](https://docs.github.com/en/actions/how-tos/write-workflows/choose-where-workflows-run/choose-the-runner-for-a-job) · [Actions 사용과 제한](https://docs.github.com/en/actions/concepts/billing-and-usage)

새 유료 API, 결제 연결·유료 러너·한도 우회용 자체 러너는 추가하지 않는다. 검증에 필요한 실행만 수행하고 기존 artifact 보존 기간과 읽기 전용 CI 권한을 유지한다. 실행하지 않은 검증은 보류하며 공개 전환 자체를 기능 시험 통과로 기록하지 않는다. [Cloudflare 제한](https://developers.cloudflare.com/pages/platform/limits/)

현재 앱에는 서버 Functions·유료 AI·OCR 언어팩/WASM 다운로드·Firebase 동기화 의존성이 없다. 자체 숫자 OCR 워커를 정적 자산에 포함한다.

## 0.3.0 배포 이력 · 2026-12-11

검증 소스 `04f8db1`의 [후보 CI](https://github.com/andrew427dev/Notch/actions/runs/48579111480)는 단위·통합 **137/137**, Chromium/WebKit **242/242**, 구버전 복구 **2/2**, 의존성 취약점 **0건**과 빌드·포장을 통과했다. 같은 소스의 [보존·규모 CI](https://github.com/andrew427dev/Notch/actions/runs/48579111688)도 실제 구버전 업데이트 **2쌍**, 저장·복원 각각 미완료/완료 직후 강제 종료 **4상황**, 독립/정정 기록 100·1,000·10,000개 **6사례**를 통과하고 정상 종료했다. [PR #26](https://github.com/andrew427dev/Notch/pull/26)은 main `2991162dfe8877de499e04f051683d532ac0fecf`로 병합됐다. 후보 패키지는 [artifact 16421333536](https://github.com/andrew427dev/Notch/actions/runs/48579111480/artifacts/16421333536)이며 안쪽 `notch-pages.zip`의 SHA256은 `8573fe79a56a9c939a29cde01fd3e61c7ef28ed24ad39e185a9d6a3cc9787add`다. 다운로드한 원본과 이 해시의 일치를 확인했다. 실제 빌드 source는 `04f8db1fd04ef57f9b532f66b37392f75e199794`이며 main merge SHA와 구분한다.

후보 원본 3파일의 초안 보관에 이어 [v020 정식 릴리스](https://github.com/andrew427dev/Notch/releases/tag/v020-notch-030)를 발행했다. 운영 완료 근거를 포함한 최종 6파일을 다시 내려받아 SHA256이 모두 일치함을 확인했다. [후보 원본과 검증 범위](qa/candidate-0.3.0.md). [최종 보관 대조](qa/evidence/v020-archive-verification.json).

당시 운영은 **0.3.0/v020**이며 검증한 04f8db1의 동일 ZIP 배포를 확인했다. 정식·고정 주소의 각 10개 공개 자산·4개 보안 헤더·캐시가 후보와 일치한다. [두 주소 HTTP 근거](qa/evidence/v020-http-root-20261211.json). [공개 재검증2](https://github.com/andrew427dev/Notch/actions/runs/48584142446/attempts/2)는 **372/372**와 HTTP·메뉴·Chromium/WebKit 오프라인 재열기·정식 주소 오프라인 점수·독립 JSON 복원을 모두 통과했다. 최종 6파일 릴리스를 발행하고 재다운로드 SHA256 대조까지 완료했다. 실물 기기와 추가 실제 카드 양식 검증도 미완료다. 위 CI의 같은 ZIP이 이미 배포되었으므로 중복 업로드하지 않는다. 공개 검증 성공 근거와 원본 후보를 연결한 완료 증거를 생성하고 최종6파일을 발행·재다운로드 대조했다.

## 빌드·검증·포장

0.3.0부터 후보 CI는 `candidate-validation.json`에 실제 단위·브라우저·롤백·의존성 결과를 기록한다. main 병합 시 동일 Git tree·입력 지문·lock·24시간 이내 성공 근거·artifact/ZIP 해시가 모두 일치할 때만 기존 ZIP을 재사용한다. 원래 검증한 source를 그대로 보존하며, 근거 부족 시 전체 검사를 실행한다. 의존성 조회와 운영 검증은 생략하지 않는다. PR #29는141/242/2·필수 gate를 통과하고 a3cc7c0으로 병합했다. [main 실행](https://github.com/andrew427dev/Notch/actions/runs/48589291592)에서 4cdc954의 검증된 후보 재사용(`reuse=true`)과 의존성 재조회 성공을 확인했다. [실제 재사용 근거](qa/evidence/ci-reuse-20261211.json). 이 CI 재사용 artifact와 운영에 이미 배포한04f8db1의 원본 ZIP은 별도로 기록한다.

수동 `Verify Notch`의 `layout_only=true`는 좁은 WebKit 회귀3개를 조사하는 전용 작업이다. 전체 후보 job과 패키징을 실행하지 않으므로 이 성공을 배포 근거로 사용하지 않는다. PR 필수 검사는 항상 전체 후보 경로를 사용한다.

발행 후 `node scripts/release-completion.mjs <릴리스 JSON> <후보 패키지 폴더> <HTTP JSON> <공개 workflow run ID> <새 출력 폴더>`로 실제 공개 workflow가 읽은 명세까지 대조하고 완료 증거 6개를 생성한다. 보관 업로드 후 `node scripts/release-completion.mjs --verify-archive <출력 폴더> <릴리스 태그>`로 원격 파일을 새 폴더에 내려받아 SHA256을 대조한다. 원본 build-manifest의 pending 표시는 변경하지 않는다.

1. 리뷰할 소스를 고정하고 `npm ci --no-audit --no-fund`, `npm test`, `node scripts/check-config.mjs`를 실행한다. `node scripts/audit-dependencies.mjs`는 high/critical이면 실패, 조회 오류·시간 초과면 미검증으로 실패한다. 실패를 무시해 포장 단계로 진행하지 않는다.
2. `npm run build`로 타입 검사·번들·캐시를 생성한다. 소스 SHA/파일 지문/dirty 상태와 실제 dist 해시를 `.notch-build.json`에 기록한다. 로컬 의존성 디렉터리가 읽기 전용인 경우 `npm run build -- --configLoader native`로 Vite 임시 파일 생성 없이 동일 과정을 실행할 수 있다.
3. Playwright Chromium/WebKit을 설치한 허용 환경에서 `npm run e2e`를 실행한다. 시나리오 수집 `--list`는 실행 증거가 아니다. 실제 브라우저를 띄우지 못하면 미검증이다.
4. 통과한 **같은 빌드**에 `node scripts/package-release.mjs <새 출력 디렉터리>`를 실행한다. 빌드 후 소스/HEAD/상태/dist가 달라졌거나 빌드 근거가 없으면 실패한다. `_headers` 포함 파일당 25MiB·총20,000개는 프로젝트 포장 방어선이며 서비스 잔여량 확인을 대신하지 않는다.
5. 결과는 `notch-pages.zip`과 외부 `build-manifest.json`이다. manifest에는 빌드 소스·입력 지문·Node/npm/OS·lock 해시·ZIP 해시·공개 자산/설정 파일 해시·캐시 버전이 있다. 포장 자체는 시험 통과를 의미하지 않으므로 validation은 pending으로 시작한다. 미커밋 빌드는 working-tree라고 명시하며 production 발행에는 committed 소스의 재빌드·검증을 사용한다.

CI도 이 순서로 실행한다. advisory 단계에서 오류가 발생해도 다른 시험은 진행하고, 마지막 단계에서 조회 미완료 또는 고위험 의존성이 있으면 포장을 차단한다. 일반·공개 검증의 기본 러너는 Ubuntu 24.04이고, 수동 macOS 비교와 iOS Simulator가 별도로 있다. 12월 1일 Ubuntu에서 후보 `87374f7`은 단위·통합 87/87와 빌드를 통과했다. 브라우저 119/124로 종료돼 후보 ZIP 생성은 건너뛰었다. 같은 날 운영 v015는 파일 10개·보안 헤더 4개·두 엔진 오프라인 검사를 통과했고 공개 기능 40/44를 통과했다. [후보 실행](https://github.com/andrew427dev/Notch/actions/runs/46593074139) · [운영 실행](https://github.com/andrew427dev/Notch/actions/runs/46592012065)

## 발행과 검증

1. 통과 소스와 빌드 manifest를 대조한다. GitHub artifact 바깥 ZIP을 먼저 풀어 **안쪽 notch-pages.zip**을 확인한다. Cloudflare notch Production에 업로드하는 것은 앱 파일만 든 이 ZIP이다. 재빌드한 다른 ZIP으로 바꾸지 않는다.
2. 새 `docs/releases/vNNN-name.json`에는 실제 운영 URL·배포 URL, 빌드 소스·앱 버전, 공개 자산 해시·헤더·캐시 버전을 기록한다. `_headers`는 ZIP에만 포함한다. v016부터 `release`는 파일명에서 `.json`을 뺀 값과 같아야 한다. `engine`은 빌드한 계산 엔진 버전, `productionDeploymentId`는 Cloudflare 배포 UUID, `uploadZipSha256`은 업로드한 안쪽 ZIP의 SHA-256, `buildWorkflow`는 같은 소스를 검증·포장한 이 저장소의 Actions 실행 URL이다. 필수 값이 빠지거나 형식이 맞지 않으면 릴리스 선택 단계에서 중단된다. 배포 담당자는 실제 실행 결과와 ZIP 해시를 함께 대조한다. 기존 v015는 당시 형식으로 읽는다.
3. 릴리스 선택은 모든 단계가 `scripts/release.mjs`를 공유한다. 숫자 최대 v번호를 선택하고 동률은 거부한다. 명시 선택은 `NOTCH_RELEASE_MANIFEST=docs/releases/vNNN-name.json`. 선택된 파일 하나를 HTTP·브라우저·오프라인·기능 검사에 공통 전달한다.
4. `node scripts/verify-published-assets.mjs published-http.json`으로 HTTPS 상태·정확한 MIME·SHA-256·보안 헤더·캐시 버전·HTML/SW/manifest/CSS 참조 누락을 확인한다. 이 검사는 UI·오프라인·설치 검증을 대신하지 않는다.
5. `npx --no-install playwright test --config=playwright.published.config.ts`와 공개 workflow의 별도 오프라인 검사를 실행한다. 새 origin 결과는 이전 주소와 분리한다. iOS/Android 설치는 실물 기록도 별도로 남긴다.
6. 이전 배포로 롤백할 수 있도록 운영 ZIP·manifest·검증 요약·릴리스 JSON을 함께 보존한다. GitHub Release에 보관할 때 태그는 실제 배포 소스를 가리키게 한다. 원본 사진·기록·로컬 경로는 제외하고, 업로드한 각 파일을 새 디렉터리로 다시 내려받아 SHA-256을 원본과 대조한다. 12월 1일 로컬 v015 원본 ZIP(138,539바이트)은 릴리스 해시 및 내부 11개 파일과 일치했다. [GitHub Release 저장 한도](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases#storage-and-bandwidth-quotas)

### main 필수 검사 도입 시 확인할 점

12월 1일 검토 당시에는 비공개 개인 저장소의 보호 브랜치와 GitHub Pro 조건을 검토했다. 현재 저장소는 Public이며 당시 요금제 전제를 현재 제한으로 적용하지 않는다. 12월 1일 `87374f7`의 GitHub check 이름은 소스와 운영 검사가 모두 `verify`였다. 같은 이름은 어떤 검증이 성공했는지 구분할 수 없고, 워크플로 전체에 경로 필터가 있으면 문서 전용 PR 등에서 필수 검사가 대기로 남는다. 필수 검사를 설정할 때는 소스 검사의 고유한 이름을 사용하고, 모든 대상 PR에서 그 이름으로 검증 결과가 보고되는지 먼저 확인한다. [보호 브랜치](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches) · [필수 검사와 경로 필터](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks)

## 2.1.1 기록이 있는 기기의 롤백

v015는 2.1.1로 진행 중인 라운드를 열면 홈 렌더가 중단될 수 있다. 이때 같은 주소의 `/#/backup`을 새 탭에서 직접 열면 원본 JSON을 내려받을 수 있다. 2.1.1을 읽을 수 있는 검증 빌드에서 복원하고 확정 장부·타수를 대조한다. 공개 주소와 기존 기록 저장 영역을 유지한 채 진행한다. v015 ZIP의 해시, 브라우저별 백업 왕복 및 실물 기기 확인 범위는 [롤백 복구 절차](qa/rollback-recovery.md)를 따른다.

## 데이터·업데이트

origin 변경은 자동 데이터 이동이 아니다. 실제 사용자 기록은 기존 주소에서 미저장 점수와 사진 교정을 먼저 저장한 뒤 JSON 백업→새 주소 복원을 수행한다. 사진 원본과 초안은 백업에 없다. 기존 사이트 데이터·열린 입력·설치본을 테스트용으로 지우거나 강제 새로고침하지 않는다. 모든 QA는 별도 프로필·합성 데이터로 수행한다. 기존 golf-ledger IndexedDB 이름·schema 1과 과거 엔진을 유지한다.

## 검증된 배포 이력

아래는 각 배포 당시 증거이며 현재 후보의 시험 결과와 구분한다.

## 주소 변경 이력 · 2026-11-28 · Notch 이름 정리

운영 프로젝트는 **`notch`**, production·사용자 주소는 **https://notch-ave.pages.dev/** 이다. `notch.pages.dev` 대신 Cloudflare가 중복 방지 접미사 `ave`를 배정했다. 기존 `golf-ledger` 프로젝트는 `notch-legacy`로 이름만 바꿨으며 기존 두 주소·배포·저장 영역은 그대로 유지했다. 프로젝트 이름 변경은 hostname을 바꾸지 않는다.

v014의 검증된 ZIP을 변경 없이 새 production에 업로드했다. 소스 `c001274`, 배포 ID `8a510a76-8f82-4085-a489-6706f0686855`, 앱0.2.0. [v015 주소 릴리스](releases/v015-notch-address.json) · [이전 안내와 검증](qa/notch-address-20261128.md). 신규 origin 검증 결과는 해당 문서에서 별도로 기록한다. 기존 v014 결과를 새 origin의 실행 결과로 간주하지 않는다.

기존 origin의 기록은 자동 이동하지 않는다. 사용하던 기존 주소에서 미저장 입력·사진 교정을 저장/적용하고 JSON을 내보낸 뒤, 새 주소의 복원 미리보기에서 병합 결과를 확인한다. 사진 원본·작성 중 초안은 JSON에 포함되지 않는다. 두 주소 사이 자동 리다이렉트나 사이트 데이터 삭제를 하지 않는다. 설치 PWA도 새 주소에서 다시 설치하고 데이터 확인 뒤 이전 아이콘을 정리한다.

## 공개 이력 · 2026-11-28 · UX·복구 보강

최종 앱 소스 `c001274`의 [통과한 CI 빌드](https://github.com/andrew427dev/Notch/actions/runs/46109440096)를 Production과 Preview notch에 동일 Direct Upload했다. 앱0.2.0, 계산 엔진2.1.0, 캐시 `golf-ledger-ca617a15df9f4222`. [릴리스·자산 해시](releases/v014-ux-recovery.json) · [공개 배포 검증 상세](qa/ux-published-20261128.md) · [공개 검증 실행](https://github.com/andrew427dev/Notch/actions/runs/46110324746).

- Production: `e15295b2-f2c5-4c9c-a96c-f772d019d44a`.
- Preview notch: `3c87f0c5-02a1-4054-ac7e-9930914e58a0`.
- 동일 원본 ZIP과 각 파일 해시를 대조한다. 두 기존 origin·IndexedDB 스키마1을 유지한다.
- 열린 타수·사진 교정은 먼저 저장/적용한 뒤 재실행 또는 새로고침한다. 앱이 열린 편집을 강제 재로드하지 않는다.

## 공개 이력 · 2026-11-28 · 기본 E·보안 보강

[main 병합 빌드 6880119](https://github.com/andrew427dev/Notch/actions/runs/46044944210)를 기존 Production과 Preview notch에 동일하게 Direct Upload했다. 두 origin과 기존 IndexedDB 저장 영역을 유지했다. [릴리스·자산 해시](releases/v013-default-par-security.json) · [공개 배포 검증 상세](qa/published-release-20261128.md) · [공개 검증 실행](https://github.com/andrew427dev/Notch/actions/runs/46099283421).

v013의 캐시 버전은 `golf-ledger-2f5ea950a2c9b4c5`이다. 기본 상대타 E, 현재 홀 파 확정, 계산 엔진2.1, 백업 검증·사진 교정·통계 수정과 CSP 등 응답 헤더가 포함된다. `_headers`는 업로드에 포함하되 서비스 워커 캐시/HTTP 자산 해시 목록에서 제외한다. 두 주소의 자산·헤더·캐시·오프라인과 공개 기능 시험을 별도로 확인한다.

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

## 2026-12-01 후보별 검증과 보관

0.2.3의 저장·복원 수정과 당시 시험 결과는 [0.2.3 수정 기록](qa/reliability-fixes-20261201.md)에 보존했다. v015 공개 주소 검증은 그 버전의 시험을 사용해 44/44를 통과했다. [운영 실행](https://github.com/andrew427dev/Notch/actions/runs/46613662841)

0.2.4 커밋 `06d5d35`의 수정을 비교할 수 있도록 비공개 GitHub 릴리스 초안에 `notch-pages.zip`과 `build-manifest.json`을 보관했다. 두 첨부를 다시 다운로드해 바이트와 해시를 대조했다. 안쪽 앱 ZIP은 149,633바이트, SHA-256은 `10738c3be44a62d68c9c7c06bd5445102c9dafe8f84d97fde0770f4df6cb51fd`다. 0.2.5의 운영 배포에는 해당 버전의 검증 커밋에서 포장한 ZIP이 필요하다. [0.2.4 보관본](https://github.com/andrew427dev/Notch/releases/tag/untagged-6a4bda0c731b380d1353) · [0.2.4 검사](https://github.com/andrew427dev/Notch/actions/runs/46613600395)

## 12월 1일 운영 보관과 PR 검증

기존 v015 업로드 ZIP, 릴리스 명세, 검증 명세를 [비공개 릴리스](https://github.com/andrew427dev/Notch/releases/tag/v015-notch-address)에 보관했다. 세 파일을 별도 디렉터리에 다시 내려받아 기존 파일과 SHA-256을 대조했다. ZIP의 공개 파일 10개는 운영 명세와 일치했다.

PR에서는 변경 경로에 따라 후보 검증과 구성 검사를 실행하고, 고유한 `Notch PR gate`가 필요한 검사 결과를 확인한다. 문서만 바뀐 PR도 이 검사를 보고한다. [실행 및 실제 보호 설정](https://github.com/andrew427dev/Notch/blob/audit/full-review-20261201/docs/qa/verification-after-fixes-20261201.md)

# 무료 운영과 배포

목표 호스팅은 Cloudflare Pages Free의 pages.dev. React 정적 산출물 dist, 빌드 npm ci && npm run build. main의 CI에서 검증한 빌드를 Pages Direct Upload로 발행한다. 첫 배포 전에 정적 자산별 25 MiB, 총 20,000개, 월 500회 빌드, 동시 빌드 1개, 20분 제한을 확인한다. 언어팩과 WASM은 배포 크기 검사를 통과해야 한다. 기본 경로에 Functions, Workers Paid, R2 또는 결제 서비스가 필요하지 않다.

CI는 엔진 정답 → 저장소/백업 통합 → 프로덕션 빌드 → 브라우저 E2E → 크기 검사 순. private 저장소는 요금제별 Actions 무료량과 초과 차단을 확인한 뒤 호스팅 러너를 켠다. 비용 차단이 확인되지 않으면 동일 CI를 자체 러너에 지정한다. 프리뷰 브랜치 빌드 범위를 제한한다. 조직 공통 결제 설정을 자동 수정하지 않는다.

배포 후 배포 ID와 URL 기록. 새 세션으로 HTTPS 200·아이콘·manifest·worker와 같은 출처 OCR 자산 확인. 실제 iOS/Android에서 설치/다시 열기, 오프라인 저장/복원, 업데이트 후 과거 스냅샷 확인. 문제가 있으면 직전 배포로 롤백하고 이전 스키마가 열 수 있는지 검증. 로컬 DB는 사이트 origin에 귀속되므로 주소 변경 전 백업이 필요하다.

선택 동기화는 Firebase Spark를 사용해 결제 계정 연결 없이 활성화한다. Firestore 무료 DB 1개, 일 읽기 50,000·쓰기 20,000·삭제 20,000 범위. 초과 시 로컬 대기열로 전환. 실제 프로젝트의 플랜과 권한을 확인한 뒤 활성화한다.

공식 문서: https://developers.cloudflare.com/pages/platform/limits/ · https://docs.github.com/en/billing/concepts/product-billing/github-actions · https://firebase.google.com/docs/firestore/quotas · https://github.com/naptha/tesseract.js/blob/master/docs/local-installation.md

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

### 새 버전 발행

1. CI에서 검증한 빌드 ZIP을 Cloudflare Pages 프로젝트 `notch`의 Production에 업로드한다. 사용자 주소는 `https://notch-ave.pages.dev/`이며 Preview 별칭이 아니다. `notch-legacy`는 이전 주소에서 기록을 내보내기 위한 보존용으로 유지한다.
2. 새 릴리스 JSON에 Production 주소 `deployment`, 사용자용 고정 주소 `appUrl`, 파일별 해시 `assets`를 기록한다.
3. 운영 검증 워크플로가 릴리스의 고유 origin마다 홈과 모든 파일 해시·MIME·보안 헤더를 검사한다. 서비스 워커 활성화 후 Chromium/WebKit 오프라인 재접속과 공개 기능 회귀를 확인한다. 현재 두 URL 필드는 같은 production 주소이므로 한 origin을 검사한다.

## 배포 기록 · 2026-11-22
프로덕션은 https://golf-ledger-498.pages.dev/ 이다. Workers Free 계정의 Pages Direct Upload 프로젝트 `golf-ledger`에 dist 루트의 파일 8개를 올렸다. 프로젝트는 Git 자동 배포 방식과 별개다. 재배포 시 CI 성공 커밋에서 `npm ci && npm run build`를 실행하고 dist 내부를 압축해 해당 프로젝트의 새 production deployment로 올린다. 사이트 루트에서 manifest와 sw.js가 열려야 한다.

GitHub Actions 계정 예산은 $0, 초과 사용 차단 상태를 확인했다. CI 실행 https://github.com/andrew427dev/Notch/actions/runs/45000646443 에서 Node 19개, 모바일 브라우저 8개와 타입 검사·빌드 통과. 대상 커밋 5094f32b13401126af8bb1af87c64c871a68fab4. 직접 배포한 파일과 로컬 빌드의 바이트 일치 확인. 배포 후 Chrome에서 한국어 홈이 열렸다.

iOS Simulator 설치 시험은 Safari 공유 시트 → 홈 화면 추가 → SpringBoard 아이콘 → 독립 앱 실행을 검사한다. 실제 기기에서 오프라인 앱을 검수할 때는 처음 홈 화면 아이콘으로 앱을 온라인에서 열어 홈이 열리고 오프라인 자산 저장이 완료된 뒤 비행기 모드로 전환한다.

## 2차 프로덕션 · 2026-11-22
기존 Pages 프로젝트와 origin에 Direct Upload했다. 검증된 앱 소스 9c9dc81e64fbf925b7a8ef55d2e14424f230b4fc. 테스트 통과 빌드와 업로드 빌드의 자산 집합 지문은 golf-ledger-2fc1b44ee7c29c71이다. 이 시점에 d603d446에서 32fdbe2a로 전환했다. 전환으로 사용자의 로컬 보관함 origin은 유지된다.

- 운영 https://golf-ledger-498.pages.dev/ · 고정 배포 https://32fdbe2a.golf-ledger-498.pages.dev/
- 코드 CI https://github.com/andrew427dev/Notch/actions/runs/45006383525 · 타입 검사·빌드·27개 Node 시험, 모바일 Chromium/WebKit 20개 E2E 통과.
- 운영 검증 https://github.com/andrew427dev/Notch/actions/runs/45006619377 · 새 WebKit 컨텍스트에서 서비스 워커를 차단해 원본 응답을 읽었다. 운영 홈 응답과 index·manifest·서비스 워커·JS·CSS·OCR 워커·아이콘 2개의 MIME·SHA-256 일치. 운영 홈 캡처는 같은 실행의 production-home 아티팩트다.
- 운영 PWA의 사진 교정 화면에서 사용자 제공 카드의 비식별 점수표를 선택했다. 실제 브라우저 워커가 파 18셀과 총타 18셀을 맞혔다. 전반 +7, 후반 +1, 합계 80타. 저신뢰 17·18번 홀은 ‘확인 필요’, 선택 전 0셀 적용 비활성. 수동 입력·실시간 계산·OCR은 로컬에서 동작한다.
- 앱 코드 커밋 이후 main 변경은 테스트·검증 워크플로·설명 문서·배포 해시 목록이다. 재배포는 새 자산 지문과 운영본을 다시 대조한다.

iOS Simulator 설치 재검증 성공. Safari의 공유 동작을 앱과 시스템 양쪽에서 찾고, 홈 화면 전환 후 실제로 누를 수 있는 아이콘을 선택하도록 UI 시험을 수정했다. 운영 사이트에서 ‘홈 화면에 추가’와 확인 → SpringBoard 아이콘 → 독립 웹앱 실행 → 새 라운드 화면까지 통과했다. 실행 https://github.com/andrew427dev/Notch/actions/runs/45011526444 . 실물 iPhone·Android 설치와 실기기 오프라인 복원은 별도 미검증이다.

## 공개 HTTP 검사와 CI 유지보수 브랜치

브라우저 설치 없이 `node scripts/verify-published-assets.mjs published-http.json`으로 최신 릴리스의 자산·MIME·보안 헤더·캐시 버전을 검사할 수 있다. 실패하면 exit 1과 미검증 JSON을 남긴다. 이 검사는 UI·오프라인·설치를 대체하지 않는다.

이번 브랜치의 일반·공개 CI는 Ubuntu24.04 기본값과 macOS 수동 비교 옵션을 준비했으며 iOS는 macOS에 유지했다. 실제 runner 검증 전이므로 아직 운영 CI 전환 완료로 보지 않는다. [변경·검증·복구 후 순서](qa/maintenance-quality-20261128.md)를 따른다. 새 Actions 자동 예약은 없고 운영 앱 재배포도 하지 않았다.

# 무료 운영과 배포

목표 호스팅은 Cloudflare Pages Free의 pages.dev. React 정적 산출물 dist, 빌드 npm ci && npm run build. GitHub의 기본 브랜치를 프로덕션으로 지정한다. 첫 배포 전에 정적 자산별 25 MiB, 총 20,000개, 월 500회 빌드, 동시 빌드 1개, 20분 제한을 확인한다. 언어팩과 WASM은 배포 크기 검사를 통과해야 한다. 기본 경로에 Functions, Workers Paid, R2 또는 결제 서비스가 필요하지 않다.

CI는 엔진 정답 → 저장소/백업 통합 → 프로덕션 빌드 → 브라우저 E2E → 크기 검사 순. private 저장소는 요금제별 Actions 무료량과 초과 차단을 확인한 뒤 호스팅 러너를 켠다. 비용 차단이 확인되지 않으면 동일 CI를 자체 러너에 지정한다. 프리뷰 브랜치 빌드 범위를 제한한다. 조직 공통 결제 설정을 자동 수정하지 않는다.

배포 후 배포 ID와 URL 기록. 새 세션으로 HTTPS 200·아이콘·manifest·worker와 같은 출처 OCR 자산 확인. 실제 iOS/Android에서 설치/다시 열기, 오프라인 저장/복원, 업데이트 후 과거 스냅샷 확인. 문제가 있으면 직전 배포로 롤백하고 이전 스키마가 열 수 있는지 검증. 로컬 DB는 사이트 origin에 귀속되므로 주소 변경 전 백업이 필요하다.

선택 동기화는 Firebase Spark를 사용해 결제 계정 연결 없이 활성화한다. Firestore 무료 DB 1개, 일 읽기 50,000·쓰기 20,000·삭제 20,000 범위. 초과 시 로컬 대기열로 전환. 실제 프로젝트의 플랜과 권한을 확인한 뒤 활성화한다.

공식 문서: https://developers.cloudflare.com/pages/platform/limits/ · https://docs.github.com/en/billing/concepts/product-billing/github-actions · https://firebase.google.com/docs/firestore/quotas · https://github.com/naptha/tesseract.js/blob/master/docs/local-installation.md

## 배포 기록 · 2026-11-22
프로덕션은 https://golf-ledger-498.pages.dev/ 이다. Workers Free 계정의 Pages Direct Upload 프로젝트 `golf-ledger`에 dist 루트의 파일 8개를 올렸다. 프로젝트는 Git 자동 배포 방식과 별개다. 재배포 시 CI 성공 커밋에서 `npm ci && npm run build`를 실행하고 dist 내부를 압축해 해당 프로젝트의 새 production deployment로 올린다. 사이트 루트에서 manifest와 sw.js가 열려야 한다.

GitHub Actions 계정 예산은 $0, 초과 사용 차단 상태를 확인했다. CI 실행 https://github.com/andrew427dev/golf-ledger/actions/runs/45000646443 에서 Node 19개, 모바일 브라우저 8개와 타입 검사·빌드 통과. 대상 커밋 5094f32b13401126af8bb1af87c64c871a68fab4. 직접 배포한 파일과 로컬 빌드의 바이트 일치 확인. 배포 후 Chrome에서 한국어 홈이 열렸다.

iOS Simulator 설치 시험은 Safari 공유 시트 → 홈 화면 추가 → SpringBoard 아이콘 → 독립 앱 실행을 검사한다. 실제 기기에서 오프라인 앱을 검수할 때는 처음 홈 화면 아이콘으로 앱을 온라인에서 열어 ‘오프라인 준비됨’을 확인한 뒤 비행기 모드로 전환한다.

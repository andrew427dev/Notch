# 무료 운영과 배포

목표 호스팅은 Cloudflare Pages Free의 pages.dev. React 정적 산출물 dist, 빌드 npm ci && npm run build. GitHub의 기본 브랜치를 프로덕션으로 지정한다. 첫 배포 전에 정적 자산별 25 MiB, 총 20,000개, 월 500회 빌드, 동시 빌드 1개, 20분 제한을 확인한다. 언어팩과 WASM은 배포 크기 검사를 통과해야 한다. 기본 경로에 Functions, Workers Paid, R2 또는 결제 서비스가 필요하지 않다.

CI는 엔진 정답 → 저장소/백업 통합 → 프로덕션 빌드 → 브라우저 E2E → 크기 검사 순. private 저장소는 요금제별 Actions 무료량과 초과 차단을 확인한 뒤 호스팅 러너를 켠다. 비용 차단이 확인되지 않으면 동일 CI를 자체 러너에 지정한다. 프리뷰 브랜치 빌드 범위를 제한한다. 조직 공통 결제 설정을 자동 수정하지 않는다.

배포 후 배포 ID와 URL 기록. 새 세션으로 HTTPS 200·아이콘·manifest·worker와 같은 출처 OCR 자산 확인. 실제 iOS/Android에서 설치/다시 열기, 오프라인 저장/복원, 업데이트 후 과거 스냅샷 확인. 문제가 있으면 직전 배포로 롤백하고 이전 스키마가 열 수 있는지 검증. 로컬 DB는 사이트 origin에 귀속되므로 주소 변경 전 백업이 필요하다.

선택 동기화는 Firebase Spark를 사용해 결제 계정 연결 없이 활성화한다. Firestore 무료 DB 1개, 일 읽기 50,000·쓰기 20,000·삭제 20,000 범위. 초과 시 로컬 대기열로 전환. 실제 프로젝트의 플랜과 권한을 확인한 뒤 활성화한다.

공식 문서: https://developers.cloudflare.com/pages/platform/limits/ · https://docs.github.com/en/billing/concepts/product-billing/github-actions · https://firebase.google.com/docs/firestore/quotas · https://github.com/naptha/tesseract.js/blob/master/docs/local-installation.md

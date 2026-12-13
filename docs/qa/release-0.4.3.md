# Notch 0.4.3 운영 검증 · 2026-12-13

[운영 앱](https://notch-ave.pages.dev/) · [고정 주소](https://ed4665a6.notch-ave.pages.dev/) · [v022 명세](../releases/v022-notch-043.json) · [검사 절차](stability-043.md)

## 배포 원본

[PR #38](https://github.com/andrew427dev/Notch/pull/38)의 [빌드 소스](https://github.com/andrew427dev/Notch/commit/c2a7b1884ab893d24989faad6fa0608b9c05270f)는 `c2a7b1884ab893d24989faad6fa0608b9c05270f`이다. [후보 검사](https://github.com/andrew427dev/Notch/actions/runs/49105904065/attempts/1)의 artifact 16673351488에서 배포용 ZIP을 분리했다. 업로드 ZIP의 SHA-256은 `b606dbb143dee75d47ae1ba62004c98fe18e7f63232b1badeb0dd08f940e5c98`다. 로컬 빌드와 ZIP 내부의 앱 10개 파일 및 헤더 설정 1개를 대조했다. [미리보기](https://e8ec92ad.notch-ave.pages.dev/)와 운영 환경에 같은 ZIP을 사용했다. [병합 커밋](https://github.com/andrew427dev/Notch/commit/8d175a70e776ef91598d4270333c8fe6a9c01d46)의 전체 트리와 후보 트리가 일치했고 [병합 후 검사](https://github.com/andrew427dev/Notch/actions/runs/49116093039)도 통과했다.

| 단계 | 확인 범위 |
|---|---|
| 후보 | 단위·통합 254건, Chromium·WebKit 354건, 구버전 백업 복원 2건 통과. 재시도와 건너뛴 항목은 0건이다. |
| [독립 검산](evidence/v022-independent.json) | 2~8인과 3·6·9·18홀의 원본, 단가 변경, 홀 정정 25,200개 상태 일치. 실행 시드는 12132004, 12132005, 12132006이다. |
| [데이터 보존](https://github.com/andrew427dev/Notch/actions/runs/49105904064) | 이전 정식 ZIP 3개와 후보를 대조했다. 같은 주소에서 0.4.0 → 0.4.3 → 0.4.0을 시험했다. 열린 탭과 오프라인 재시작에서 정산 7,000원·통계 2건이 유지됐다. 손상된 실행 파일을 복구했고 복귀 후 중복 병합을 막았다. |
| [규모 검사](evidence/v022-preservation.json) | 저장·복원 중 종료 2건, 개별 기록과 연속 정정 이력 각각 100개·1,000개·10,000개. 데스크톱 Chromium에서 6개 사례의 복원 건수가 일치했다. |
| [미리보기 검사](https://github.com/andrew427dev/Notch/actions/runs/49115411157) | 브라우저 87건과 정적 파일, 헤더, 오프라인 재실행 및 독립 복원 통과. [시험 주소 명세](https://github.com/andrew427dev/Notch/blob/1925f7957da3ca3df51772ab848862f5767f4068/docs/qa/preview-043.json)는 별도 검증 브랜치에서만 사용한다. |

## 운영 브라우저와 설치

[배포 명세 PR #39](https://github.com/andrew427dev/Notch/pull/39)를 병합한 뒤 [운영 회귀 검사](https://github.com/andrew427dev/Notch/actions/runs/49116519280)에서 총 582건을 통과했다. [브라우저별 결과](evidence/v022-browser-checks.json)와 [운영 HTTP 대조](evidence/v022-published-http.json)를 함께 보관했다.

| 주소 | Chromium | WebKit | 파일 및 헤더 |
|---|---:|---:|---|
| 운영 주소 | 146건 | 145건 | 자산 10개, 보안 헤더 4개와 캐시 버전 일치 |
| 고정 주소 | 146건 | 145건 | 자산 10개, 보안 헤더 4개와 캐시 버전 일치 |

두 주소에서 사진 교정과 결과 장부 이동, 온라인 재방문과 오프라인 실행을 확인했다. 운영 주소의 Chromium에서 오프라인 점수를 저장한 뒤 다시 열고 별도 브라우저에서 백업을 복원했다. WebKit의 연결 차단 후 간편 경기 복귀는 격리한 후보 서버에서 확인했다. [미리보기 HTTP 결과](evidence/v022-preview-http.json)의 파일 해시와 헤더도 운영 명세와 일치했다.

기존 캐시를 사용한 Mac Chrome에서는 처음에 0.4.0이 표시됐다. 온라인에서 다시 불러오자 설치·도움말 버전이 0.4.3으로 바뀌었다. 고정 주소에서도 0.4.3을 확인했다.

- [iPhone 17 Pro 시뮬레이터](https://github.com/andrew427dev/Notch/actions/runs/49116645251)에서 iOS 26.2 Safari로 홈 화면에 추가했다. 설치한 아이콘을 눌러 전체 화면으로 열고 고급 경기 설정의 ‘이번 라운드’ 제목을 확인했다.
- [Android 15 에뮬레이터](https://github.com/andrew427dev/Notch/actions/runs/49116674653)에서 Chrome으로 홈 화면에 추가했다. 런처의 Notch 아이콘으로 실행한 뒤 독립 화면에 ‘나의 라운드’가 표시됐다. 이 환경에서는 WebAPK 패키지가 새로 생성되지 않았다.

[설치 시험 결과](evidence/v022-mobile-checks.json)에 두 플랫폼의 시험 전후 서비스 워커 SHA-256과 Android의 첫 화면 HTML SHA-256을 기록했다. 모두 v022와 일치했다. 실물 기기와 화면 읽기 기능은 후속 검증 대상이다.

## 배포 파일 보관

[정식 릴리스](https://github.com/andrew427dev/Notch/releases/tag/v022-notch-043)의 태그는 빌드 소스 `c2a7b18`을 가리킨다. 배포 ZIP과 명세·검사 결과 5개, 화면·후보 측정·의존성·보존·운영 검사의 원본 ZIP 5개를 공개했다. 공개 후 첨부 11개를 다시 내려받아 크기와 SHA-256을 대조하고 ZIP 6개의 CRC를 확인했다. [재다운로드 검증 기록](evidence/v022-archive-verification.json)

빌드 명세의 `pending`은 포장 시점의 상태다. [최종 검증 기록](evidence/v022-release-completion.json)에서 검증 소스와 운영 명세, 업로드 ZIP과 검사 실행을 함께 대조할 수 있다.

메인 JavaScript는 축소 후 약 510 kB, gzip 압축 후 약 153 kB로 Vite의 500 kB 경고가 남는다. 향후 분할 시 첫 화면 속도와 오프라인 경기·사진 교정 경로를 다시 검증한다.

## 미리보기에서 직접 확인한 사진 교정

기존 개인 스크린 카드 1장을 데스크톱 Chrome의 격리된 시험 경기에서 다시 읽었다. 18홀의 파·상대타·총타, 전반과 후반의 인쇄 합계가 모두 원본과 일치했다. 처음에는 적용할 수 있는 셀이 0개였다. 모든 타수를 선택해도 파가 다른 10개 홀을 승인하기 전까지 적용이 잠겼다. 승인 후 새 입력 18개와 기존 타수 변경 0개를 확인했다. 저장하고 새로고침한 다음 전반 43타, 후반 37타와 다른 선수의 미입력 상태를 대조했다. 사진 및 개인 백업은 첨부하지 않았다.

## 사용 중 업데이트와 복구

운영 배포 ID는 `ed4665a6-c09f-4c0f-83d9-60253f2334f3`, 캐시는 `golf-ledger-525aaea8bb4c4baf`다. 열린 탭의 점수와 사진 교정을 먼저 저장하고 JSON 백업을 받는다. 온라인에서 다시 열고 설치·도움말에서 0.4.3과 오프라인 실행 파일 상태를 확인한다. 실행 파일만 손상된 경우 연결 후 복구를 선택한다. 사이트 데이터와 앱을 삭제하지 않는다.

운영 회귀 시 직전 [0.4.0 명세](../releases/v021-notch-040.json)와 [원본 ZIP](https://github.com/andrew427dev/Notch/releases/tag/v021-notch-040)의 SHA-256을 확인하고 같은 운영 주소에 되돌린다. 0.4.0에서는 갈라진 정정본 선택과 새 검증 기능을 사용할 수 없으므로 백업을 보존하고 양쪽에서 동시에 편집하지 않는다. 0.4.2 파일은 최신 앱에서 검토한 후 다시 내보낸다. 간편 장부를 읽지 못하는 0.3.0으로 내리지 않는다.

[실사용 확인표](device-photo-checklist.md)에서 실물 기기, 보조 기술, 추가 카드 양식과 신규 사용자 시간을 분리해 기록한다. 실제 개인 자료는 첨부하지 않는다.

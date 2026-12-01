# Notch 수정 후 검증 기록 · 2026-12-01 KST

## 재연결 후 최종 판정 · 18:19 KST 검증 종료

| 대상 | 확인 결과 |
|---|---|
| [운영 v015](https://notch-ave.pages.dev/) | 앱 0.2.0 / 엔진 2.1.0 · 운영 소스 `c0012746e6f48d5091a0684c133cee064181b913` · Pages 배포 ID `8a510a76-8f82-4085-a489-6706f0686855`. 운영 배포 변경 없음. |
| [PR #3](https://github.com/andrew427dev/Notch/pull/3) | 검토 가능(Ready for review), 미병합. 앱 0.2.4 / 엔진 2.1.1. 최종 검사 소스 [`06d5d3506660ea1c5e5d05e4072306c454fd3f9b`](https://github.com/andrew427dev/Notch/commit/06d5d3506660ea1c5e5d05e4072306c454fd3f9b). main은 `c9f417a`. |
| [후보 전체 회귀](https://github.com/andrew427dev/Notch/actions/runs/46613600395) | Ubuntu 단위·통합 **94/94**, 브라우저 **132/132**, 타입·빌드·의존성 검사·포장 통과. 적용 범위를 판단한 작업, 워크플로 설정 검사 및 최종 PR 검사 통과. [후보 job](https://github.com/andrew427dev/Notch/actions/runs/46613600395/job/142524965267) |
| [운영 주소 전체 회귀](https://github.com/andrew427dev/Notch/actions/runs/46613662841) | **44/44**. 운영 주소 1개에서 Chromium·WebKit 각각 22건. 프리셋 10P·정산 +90P·원본/정정본·백업 복원과 이름 검색·재열기를 포함한다. 자산 10개 SHA-256·MIME, 헤더 4개, 서비스워커 캐시 일치. 두 브라우저 모두 실제 네트워크 차단 후 홈·새 라운드에 진입했다. [HTTP 지문](evidence/v015-production-http-20261201.json) |
| [운영 iOS 설치](https://github.com/andrew427dev/Notch/actions/runs/46611043462/job/142516067997) | iPhone 17 Pro / iOS 26.2 시뮬레이터·Xcode 26.2. XCTest **1/1**. Safari에서 추가 → 홈 아이콘 → 독립 `com.apple.webapp` → 새 라운드 → 라운드 시작까지 도달. 실제 WebClip 1개, 제목 `Notch`, 주소 `https://notch-ave.pages.dev/`, `FullScreen=True`. 검사 소스 `c2caaf3`; 최종 PR의 추가 변경은 v015용 브라우저 시험 6파일이다. |
| [실사진 브라우저 QA](device-photo-checklist.md) | 0.2.4 `2b3189a` 실제 Mac Chrome·격리한 localhost. 스크린 카드 원본 1장을 File/DataTransfer로 제품 파일 입력에 전달했다. 실제 Worker와 IndexedDB에서 승인 전 미입력, 승인·저장·재열기 후 파/상대타/Gross 각각 18/18, **43 + 37 = 80**을 확인했다. 다른 선수의 점수는 미입력이다. OS 파일 선택 창 완료와 실물 기기 시험은 미확인. |

### 발견한 결함과 릴리스 차이

- [첫 운영 재실행](https://github.com/andrew427dev/Notch/actions/runs/46607942314)은 43/44였다. WebKit에서 10P 프리셋의 첫 숫자가 기본값 1로 남아 사용자가 입력하려던 +90P 대신 +9P가 됐다. [다음 실행](https://github.com/andrew427dev/Notch/actions/runs/46610987831)에서는 프리셋을 통과했고, 기록 검색 첫 입력이 비어 43/44였다. 실제 Mac Chrome에서 화면 전환 직후 입력란에 준 포커스가 제목으로 이동하는 현상을 확인했다.
- 0.2.4는 화면을 그리기 전에 제목 또는 돌아갈 항목의 포커스를 복원한다. Mac Chrome에서 첫 키보드 입력 유지·10P 미리보기·저장 카드를 확인했고 후보 Chromium·WebKit 회귀를 통과했다. 기존 v015의 공개 시험은 제목에 포커스가 도달한 뒤 입력하고 저장 전후 값을 확인한다. **v015에서 즉시 입력한 첫 글자가 사라질 가능성은 후보가 배포될 때까지 남는다.**
- [첫 후보 실행](https://github.com/andrew427dev/Notch/actions/runs/46607813064)은 126/130이었다. 0.2.4 후속 수정에서 ‘직전 입력 복구’가 해당 셀의 초안·입력 오류를 초기화하도록 하고, 다른 선수의 초안은 보존한다. 실제 저장 실패 원인이 타수 입력란에 남도록 했다. [제품 수정 커밋](https://github.com/andrew427dev/Notch/commit/c2caaf3300ba53ddae431546040365dad00632e1)
- iOS의 [첫 실패](https://github.com/andrew427dev/Notch/actions/runs/46596009266)는 공유 메뉴 설치 항목 탐색, [다음 실패](https://github.com/andrew427dev/Notch/actions/runs/46607271553)는 앱 전환기에서의 아이콘 탐색이었다. 최종 검사는 홈 화면에 실제 앱 아이콘이 나타난 후 설치된 Notch를 실행한다.

### 보관·보호 및 남은 작업

- [최종 후보 아티팩트](https://github.com/andrew427dev/Notch/actions/runs/46613600395/artifacts/15470925395)에는 빌드 명세와 내부 `notch-pages.zip`이 있다. 마지막 CI는 소스 상태 `committed`, ZIP 안의 11파일과 빌드 산출물을 바이트별로 대조했다. 내부 배포 ZIP SHA-256은 `10738c3be44a62d68c9c7c06bd5445102c9dafe8f84d97fde0770f4df6cb51fd`이다. Actions 외부 포장 ZIP의 별도 SHA-256은 `95e8fdf3989b7c3382048edf7300a761944a7a52f2c582dbf2460a0d73b89985`다. GitHub에서 아티팩트 다운로드는 성공했다. 최종 배포 ZIP의 독립 재해시와 비공개 장기 릴리스 보관은 Mac이 다시 오프라인이 되어 보류했다. 표시된 아티팩트 만료는 **12월 3일 18:19 KST**다.
- [직전 통과 후보](https://github.com/andrew427dev/Notch/actions/runs/46610926716)는 같은 제품 코드의 `c2caaf3`. 그 ZIP을 별도로 내려받아 149,633바이트·11파일 CRC와 개별 해시를 대조했다. 해시는 `1061998c6400650beb8826782139eafe5d931924992b329dd21ae739853f0b0d`로 최종 ZIP과 구분한다. 기존 운영 롤백용 [v015 릴리스](https://github.com/andrew427dev/Notch/releases/tag/v015-notch-address)는 재다운로드 검증을 마친 장기 보관본이다.
- [main 보호 규칙](https://github.com/andrew427dev/Notch/rules/28458860)을 활성화했다. 기본 브랜치에는 PR을 거치며 삭제·강제 푸시를 제한하고 검토 대화를 해결해야 한다. `Notch PR gate`의 실패와 성공 전달을 관찰했다. 이 워크플로가 main에 들어간 뒤 필수 상태 검사로 지정해야 이후 독립 PR도 같은 검사를 생성할 수 있다.
- 12월 청구 화면 확인 시 사용액은 재개 직전 $1.11 / $18, 후속 검사 전 $2.16 / $18(잔여 $15.84)이었다. 저장공간 표시는 0 / 2 GB였다. 마지막 실행들 반영 후 청구 화면은 재조회하지 못했다. 플랜·예산·공개 설정은 그대로다.
- 실물 iPhone·Android의 오프라인 입력·재열기·키보드·터치·VoiceOver/TalkBack, 필드 종이 카드 및 다른 스크린 양식, 대형 사진의 메모리 한계는 남아 있다. 실제 사용자 기록의 주소 이전은 수행하지 않았다.

---

## 이전 점검 이력 · Mac 재연결 전 상태

아래는 12월 1일 앞선 점검 시점의 기록이다. 현재 상태는 위 최종 판정을 따른다.

## 운영과 PR 기준

| 대상 | 소스 및 결과 |
|---|---|
| [운영 v015](https://notch-ave.pages.dev/) | 앱 0.2.0 / 엔진 2.1.0, 앱 소스 `c0012746e6f48d5091a0684c133cee064181b913`, 배포 ID `8a510a76-8f82-4085-a489-6706f0686855`. 이번 수정의 운영 배포 없음. |
| main | `c9f417a2ddb99314734726da42c5c4d51bbcc4de`. PR #1·#2 병합 완료. |
| [PR #3](https://github.com/andrew427dev/Notch/pull/3) | 원격 조회 시 `maintenance/quality-20261128`의 `87374f760978f5c6dba81f9b4d02afbe90448948`, Draft. 0.2.3 / 2.1.1. |
| 0.2.4 / 2.1.1 수정 후보 | Mac의 `notch-dev`, 브랜치 `fix/reliability-20261201` 커밋 `2b3189a1564680630c49418f8dfd95f2777e0c2c`. 작업 트리 clean 확인. Git 트리 `867a4dc46b619f2404dc0d36439f91d030335802`, 부모 `87374f7`. 전송 도중 개발 환경 연결이 끊겼다. 원격 PR HEAD와 커밋 조회를 다시 확인했을 때 위 후보는 원격에 없었다. 재연결 후 전송 전후 원격을 대조하고 fast-forward로만 올린다. |

## 이번 수정과 검증 수준

| 영역 | 변경 및 확인 내용 |
|---|---|
| 손상된 기록과 복구 | 표시할 수 없는 객체형 라운드 제목이 메뉴와 복원 미리보기를 다시 중단시키는 경로를 수정했다. IndexedDB 취소 오류의 빈 사유와 라운드 생성 실패 시 재시도를 다뤘다. 점수 실패 주입은 라운드 생성 완료까지 기다린다. |
| 같은 타수의 두 탭 입력 | 마지막 저장값과 이 탭 초안을 따로 표시하고 저장값 유지·초안 재시도를 제공한다. 재시도 직전 선수와 저장값을 다시 대조한다. 다음 홀 미입력과 재열기·내보내기의 값을 확인하는 회귀를 작성했다. |
| 통계와 백업 | 정정본이 먼저 오는 백업의 병합·교체에서 원본과 사본을 보존하고 같은 대표 확정본을 선택한다. 1만 사본 합성 체인에서 Mac Node의 목록 그룹 계산 약 4,234 → 2.16 ms, 통계 대표 선택 약 4,662 → 2.09 ms. 화면 목록은 50건씩 연다. 이 수치는 단말 렌더 시간과 별개다. |
| 사진 교정 | 개인 전후반 2단형과 일반 표의 설정을 분리하고 어두운 배경을 처리한다. 실물 스크린 캡처 1장(1090 × 2048)을 로컬에서 검사했다. 원본 전체와 개인정보를 뺀 표 영역 각각에서 자동·개인 모드 모두 파 18/18, 상대타 18/18, Gross 18/18, 누락·오독 0. 승인 전 점수 미반영, 제품 저장 함수로 18건 명시 승인 후 43 + 37 = 80(+8), 다른 선수 미입력을 확인했다. 합성 카드 8조건도 검사했다. 실사진 브라우저 버튼 조작, 필드 종이 카드 및 실제 저메모리 단말은 미검증이다. 사진은 저장소에 포함하지 않았다. |
| Figma | 기존 UX 페이지에 [오류 시 원본 보존](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=91-1337), [손상 기록 복원 미리보기](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=91-1346), [두 탭 충돌 해결](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=91-1390)을 반영하고 렌더와 텍스트 경계를 검수했다. 이 페이지의 화면·상태 36개, 공통 Variant 세트 3개. |
| 릴리스·CI | 새 릴리스 v016부터 엔진·배포 ID·소스·검증 실행 링크·ZIP 해시를 검사한다. 기존 v015 호환 유지. 후보의 워크플로는 Node 24 액션을 SHA로 고정하고 PR 파일 범위에 맞는 필수 검사를 선택한다. 운영용 0.2.0 기록 시험을 main에서 수정해 둔 버튼·폼 계약과 일치시켰다. |

0.2.4 로컬 단위·통합 **94/94**, TypeScript·Vite 빌드·워크플로 설정 검사 통과. 후보 브라우저 130건 및 운영 44건은 수집을 확인했다. 수정 커밋의 Ubuntu 전체 회귀, 운영 44건의 재실행과 새 후보 ZIP 생성은 보류 상태다.

## 실제 GitHub Actions

| 대상 | 실행 결과 |
|---|---|
| [0.2.3 후보](https://github.com/andrew427dev/Notch/actions/runs/46593074139) | Ubuntu에서 러너 시작 후 완료. 단위·통합 87/87, 브라우저 119/124. 위 복구·두 탭·시험 준비 문제로 5건 실패. |
| [현재 운영 주소의 44건](https://github.com/andrew427dev/Notch/actions/runs/46592012065) | 러너 시작 후 40/44. 두 시험이 두 브라우저에서 버튼명·폼 역할 차이로 중단. 공개 자산 10개, 보안 헤더 4개와 Chromium·WebKit 네트워크 차단 후 오프라인 재실행은 통과했다. |
| [운영 주소의 iOS 설치](https://github.com/andrew427dev/Notch/actions/runs/46596009266) | macOS 러너가 9분 실행됐다. iPhone 17 Pro / iOS 26.2 시뮬레이터에서 운영 홈과 Safari 공유 메뉴까지 열었다. 설치 항목을 찾지 못해 xcodebuild 65로 종료, WebClip 생성·SpringBoard 독립 실행은 미확인. |
| 보관 태그가 시작한 이전 주소 검사 | 과거 소스의 태그 생성이 당시 워크플로를 시작했다. [공개 검사](https://github.com/andrew427dev/Notch/actions/runs/46596381390)는 실패, [시뮬레이터](https://github.com/andrew427dev/Notch/actions/runs/46596381377)는 취소 완료. 위 v015 새 주소의 실적으로 계산하지 않는다. |

12월 계정 청구 화면에서 작업 전 포함 컴퓨팅 사용액 $0.11 / $18, 표시 잔여 $17.89, 추가 청구 $0를 확인했다. 이후 macOS 실행과 태그 CI의 반영 후 잔액은 미확인이다.

## 롤백 및 재개 순서

[비공개 v015 보관 릴리스](https://github.com/andrew427dev/Notch/releases/tag/v015-notch-address)에 과거 운영 ZIP(138,539바이트), 릴리스 명세, 보관 검증 명세를 올렸다. 다시 내려받아 ZIP CRC·내부 파일 11개와 명세의 공개 파일 10개를 대조했다. ZIP SHA-256은 `f61d5b46a5a37087502da952016251efcd584cf3c6f52ad25428bb3b9799f717`이다.

1. Mac 연결 복구 시 PR HEAD와 0.2.4 로컬 Git 객체부터 대조한다. 동일 커밋 또는 진행 중인 실행을 다시 생성하지 않는다.
2. 실제 계정 잔액과 중복 실행을 확인하고 Ubuntu에서 v015 공개 44건, 후보 130건을 실행한다. 실제 테스트 결과와 검증 ZIP 해시를 기록한다.
3. iOS 자동화 수정 3개 커밋을 [별도 브랜치](https://github.com/andrew427dev/Notch/compare/87374f760978f5c6dba81f9b4d02afbe90448948...8ff87233f720f0ec37d663040d4134f4fae3a2af)에 보존했다. 최종 `8ff8723`은 성공한 과거 Safari 공유 메뉴 제스처를 복원한다. Xcode별 사용 가능한 iPhone을 조회해 맞는 SDK를 우선하고, 공유 영역 안의 실제 문구로만 설치 동작을 선택한 뒤 운영 HTTPS 주소의 전체 화면 WebClip을 검사한다. [변경 근거](https://github.com/andrew427dev/Notch/blob/8ff87233f720f0ec37d663040d4134f4fae3a2af/e2e/install/README.md). 로컬 후보 반영 시 iOS 워크플로의 공통 checkout SHA와 겹치는 부분을 확인한다. Swift 빌드와 시뮬레이터 재실행은 보류 상태다. 설치된 WebClip의 주소·SpringBoard 실행을 확인한다. 시뮬레이터와 별도로 실물 iPhone·Android에서 설치, 완전 종료 후 오프라인 저장·재열기, 키보드·터치·화면읽기와 백업 복원을 검증한다.
4. 기본 브랜치 보호 및 단일 필수 검사 연동은 대기 중이다. 12월 1일 조회 시 main 보호가 꺼져 있고 규칙 집합이 0개였다. 필수 검사 도입 시 문서 전용 PR도 완료 상태를 반환해야 한다.
5. 개인 기록의 주소 이전은 사용자 데이터 작업이다. 테스트는 격리한 가상 데이터로 수행한다. 실물 필드 카드, 추가 스크린 양식·저메모리 시험 및 팀·멀티룸·동기화 확장은 별도 후속 범위다.

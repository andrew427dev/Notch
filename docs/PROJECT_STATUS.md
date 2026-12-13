# Notch 개발 현황 · 2026-12-13

## 0.4.3 운영 전환

[운영 주소](https://notch-ave.pages.dev/) · [고정 주소](https://ed4665a6.notch-ave.pages.dev/) · [v022 명세](releases/v022-notch-043.json) · [검증과 복구](qa/release-0.4.3.md)

정정본 공유 선택, 사진 교정, 매치 컨시드, 백업 호환성과 오프라인 실행 파일 복구를 반영했다. [후보](https://github.com/andrew427dev/Notch/actions/runs/49105904065/attempts/1)와 [보존](https://github.com/andrew427dev/Notch/actions/runs/49105904064), [미리보기](https://github.com/andrew427dev/Notch/actions/runs/49115411157) 검사를 통과했다. 실제 기기와 신규 사용자 시간은 [후속 확인표](qa/device-photo-checklist.md)에서 구분한다.

[운영 회귀 검사](https://github.com/andrew427dev/Notch/actions/runs/49116519280) 582건과 [iPhone 시뮬레이터](https://github.com/andrew427dev/Notch/actions/runs/49116645251) 및 [Android 에뮬레이터](https://github.com/andrew427dev/Notch/actions/runs/49116674653)의 설치·실행 시험을 통과했다. [정식 릴리스](https://github.com/andrew427dev/Notch/releases/tag/v022-notch-043) 첨부 11개를 다시 내려받아 [해시를 대조했다](qa/evidence/v022-archive-verification.json).

## 0.4.0 간편 정산 운영 배포 이력

[운영 검증과 직전 버전 전환](qa/release-0.4.0.md) · [후속 시험표](qa/device-photo-checklist.md)

| 항목 | 배포 내역 |
|---|---|
| 운영 주소 | [Notch](https://notch-ave.pages.dev/) · [고정 주소](https://0b0572be.notch-ave.pages.dev/) |
| 운영 명세 | [v021](releases/v021-notch-040.json) · 원화 quick-1.0 · 포인트 2.1.1 |
| 소스 | [e4998ce](https://github.com/andrew427dev/Notch/commit/e4998cebbebd37e65d7d4aa16f2753c5050399e1) · [PR #32](https://github.com/andrew427dev/Notch/pull/32) 병합 c1ceedd |
| [후보 빌드](https://github.com/andrew427dev/Notch/actions/runs/48993381297) | 단위·통합 175건, 브라우저 260건, 구버전 복구 2건 통과. 의존성 검사에서 보고된 취약점 0건 |
| [공개 검사](https://github.com/andrew427dev/Notch/actions/runs/48997895387) | 브라우저 394/394, 두 주소의 자산·헤더·캐시 대조와 오프라인 재실행, 정식 주소의 오프라인 점수 저장·독립 복원 통과 |
| [정식 릴리스](https://github.com/andrew427dev/Notch/releases/tag/v021-notch-040) | 태그와 실제 빌드 소스 일치. 첨부 11개 재다운로드 후 SHA256 대조 통과 |
| 추가 검증 | [기록 보존과 규모 검사](https://github.com/andrew427dev/Notch/actions/runs/48993381281) · [병합 후 검사](https://github.com/andrew427dev/Notch/actions/runs/48996383256) |

미리보기에서 4인 3홀의 정정 후 타수로 입력했다. 핸디캡 적용 전후 개인별 순액이 [계산 예시](qa/quick-round-040.md)와 일치했고 두 경우 모두 합계가 0원이었다. 같은 ZIP을 운영에 배포한 뒤 홈의 기본 금액과 도움말 버전을 확인했다.

실물 iPhone·Android 설치 및 신규 사용자의 작업 시간 비교는 후속 검증으로 남긴다. 추가 실물 스코어카드의 인식률도 이번 자동 시험만으로 판단하지 않는다.

## 12월 12일 안정화 기록

0.3.0은 이미 공개 배포됐다. 당시 앱 소스는 main과 동일했다. PR #30은 `070c815`에 병합되어 작업 폴더도 동기화됐다. 만료 예정 CI 원본 보존, lock 기반 개발 환경 복구·운영 재검증, 문서 정합 작업을 완료했다. 12월 12일 단위141/141·후보 핵심28/28·공개 핵심56/56, 두 주소 자산/헤더/SW·양 엔진 오프라인·최신 취약점0건을 확인했다. 만료 예정 원본4개와 재다운로드 해시 영수증을 릴리스에 추가 보존해 현재 첨부는11개다. 당시 실행 결과와 완료 판정은 [안정화 결과·남은 작업](qa/stabilization-20261212.md)을 따른다. 실물 기기 검증은 기존 지시대로 마지막 단계다.

## 0.3.0 배포·공개 검증·릴리스 보관 완료

B1 입력 안정화, B2/B4 구성 재사용·결과 공유, B3/B5/B7/B8 화면·기록 개선, A2/B6 사진 보호·영역 편집, 백업 변경 표시·검증 자동화·저장·초안·경로 이벤트 hook 분리를 반영했다. 검증 소스 `04f8db1`의 [후보 CI](https://github.com/andrew427dev/Notch/actions/runs/48579111480)는 단위·통합 **137/137**, Chromium/WebKit **242/242**, 구버전 복구 **2/2**, 의존성 취약점 **0건**과 빌드·포장을 통과했다. 같은 소스의 [보존·규모 CI](https://github.com/andrew427dev/Notch/actions/runs/48579111688)도 실제 구버전 업데이트 **2쌍**, 저장·복원 각각 미완료/완료 직후 강제 종료 **4상황**, 독립/정정 기록 100·1,000·10,000개 **6사례**를 통과하고 정상 종료했다. [PR #26](https://github.com/andrew427dev/Notch/pull/26)은 main `2991162dfe8877de499e04f051683d532ac0fecf`로 병합됐다.

후보 원본 3파일의 초안 보관에 이어 [v020 정식 릴리스](https://github.com/andrew427dev/Notch/releases/tag/v020-notch-030)를 발행했다. 운영 완료 근거를 포함한 최종 6파일을 다시 내려받아 SHA256이 모두 일치함을 확인했다. [후보 원본과 검증 범위](qa/candidate-0.3.0.md). [최종 보관 대조](qa/evidence/v020-archive-verification.json).

Figma 기존 50화면 렌더를 모두 검토하고 신규 3상태를 추가했다. 실제 Chrome 키보드 여정과 200%/400% 확대를 확인했고, cb70 앱 코드의 400% 선수 선택도 확인했다. 전체 화면·모든 배율·실물 접근성 통과로 확대하지 않는다. [구현·검증 범위](qa/followup-implementation-20261210.md). 운영은 **0.3.0/v020**이며 검증한 04f8db1의 동일 ZIP 배포를 확인했다. 정식·고정 주소의 각 10개 공개 자산·4개 보안 헤더·캐시가 후보와 일치한다. [두 주소 HTTP 근거](qa/evidence/v020-http-root-20261211.json). [공개 재검증2](https://github.com/andrew427dev/Notch/actions/runs/48584142446/attempts/2)는 **372/372**와 HTTP·메뉴·Chromium/WebKit 오프라인 재열기·정식 주소 오프라인 점수·독립 JSON 복원을 모두 통과했다. 최종 6파일 릴리스를 발행하고 재다운로드 SHA256 대조까지 완료했다. 실물 기기와 추가 실제 카드 양식 검증도 미완료다. 아래 표는 0.3.0 배포·공개 검증·최종 릴리스 보관의 실제 근거다.

## 구현 전 재검토 이력

12월 10일 재검토 기준 운영은 여전히 0.2.8/v019다. 검토 전 최신 main은 PR #24의 `a885356`이며 12월 3일 이후 앱 변경은 없다. 열린 기능 PR·실행/대기 CI는 없고 기존 A/B 계획의 후속 구현은 아직 반영되지 않았다. 오늘 단위·통합 104/104, 빌드·구성·의존성 검사, 두 운영 주소 자산 대조를 다시 통과했다. 4인 입력에서는 마지막 선수의 연속 `+`가 다음 홀에 기록될 수 있는 B1을 재현했다. [전체 재검토·근거·남은 작업](qa/full-review-20261210.md)

## 직전 운영본 0.3.0의 검증 기록

| 대상 | 상태와 근거 |
|---|---|
| 운영 URL | https://notch-ave.pages.dev/ · Cloudflare notch |
| 운영 앱 / 엔진 / 저장 스키마 | 0.3.0 / 2.1.1 / IndexedDB 1 |
| 운영 앱 소스 | `04f8db1fd04ef57f9b532f66b37392f75e199794` |
| 이전 배포 ID | [`be8af3c0-3264-412f-9452-c2b1ee32f865`](https://be8af3c0.notch-ave.pages.dev/) |
| 병합 | 기능 [PR #26](https://github.com/andrew427dev/Notch/pull/26) / `2991162`; 배포 명세 [PR #28](https://github.com/andrew427dev/Notch/pull/28) / `e95a65c6f49e581d844138534a888faa0bae2302` |
| 배포 ZIP | 검증된 CI artifact 16421333536의 안쪽 ZIP, SHA256 `8573fe79a56a9c939a29cde01fd3e61c7ef28ed24ad39e185a9d6a3cc9787add` |
| 배포 소스 검증 | 단위·통합137/137, Chromium/WebKit242/242, 구버전 복구2/2, 취약점0건. 별도 업데이트2쌍·강제 종료4상황·규모6사례 통과 |
| 원본 보관 | 기존 최종6파일 유지. 12월12일 CI 원본 ZIP4개·재다운로드 검증 JSON 추가로 총11파일. [원본 보존 근거](qa/evidence/v020-ci-archive-20261212.json) |
| HTTP 확인 | 정식·고정 주소 각10자산·4보안 헤더·캐시 일치. [두 주소 HTTP 근거](qa/evidence/v020-http-root-20261211.json) |
| 공개 검증 | [v020 재검증2](https://github.com/andrew427dev/Notch/actions/runs/48584142446/attempts/2), completed/success. 372/372·HTTP·메뉴·양 엔진 오프라인 재열기·정식 주소 오프라인 점수/독립 JSON 복원 통과 |
| CI 보완 | PR #29의141/242/2와 필수 gate 통과, main `a3cc7c0` 병합. [main 실행](https://github.com/andrew427dev/Notch/actions/runs/48589291592)에서 4cdc954 후보 재사용 및 의존성 재조회 성공. 배포 원본04f8db1은 유지 |
| 작업 폴더 | notch-current → notch-workspace.nosync, PR #30 병합 main `070c815` 동기화 완료. 12월 12일 lock 무결성을 대조한 캐시로 의존성을 복구해 단위141/141·표준 빌드 통과. 후속 변경·검증 결과는 안정화 기록 참조 |

[v020 릴리스](releases/v020-notch-030.json) · [직전 v019 명세](releases/v019-notch-028.json) · [0.2.8 검증 이력](qa/release-0.2.8.md)

## 0.2.8 데이터 보존 수정

12월 3일 백업의 최신 저장소 조회, 코스 변경 중 타수 초안 보존, `__notch_nan__` 이름의 초안 복원, 공개 회귀 실행 경로, 현지 날짜 파일명 수정을 완료하고 운영에 반영했다. 통과한 CI 빌드의 ZIP을 Cloudflare Production에 업로드했다. [수정·재현·검증 기록](qa/data-preservation-20261203.md)

Figma 충돌 화면의 두 버튼을 실제 재생에서 눌러 각각 선수 1의 3타·5타 저장 결과를 확인했다. 두 화면 모두 선수 2는 미입력, 라운드는 0/9홀로 표시됐다. 당시 전체 화면별 시각 대조·실사진 양식 확대·저메모리·실물 모바일 접근성 검증을 후속으로 남겼다. 현재 디자인·데스크톱 검증 결과는 첫 단락을 따르며, 실사진 다양성·저메모리·실물 모바일 검증은 여전히 별도다. [설계 근거](qa/desktop-card-and-design-20261201.md) · [기기 체크리스트](qa/device-photo-checklist.md)

## 0.2.5 수정과 직접 확인

백업 교체 뒤 재개한 초안은 보관된 프리셋 출처를 다시 확인한다. 파일과 기기 내 과거 기록에서 잘못 연결된 출처는 사용자 확인 후 복구할 수 있다. 프리셋과 코스의 동시 편집, 사진끼리 어긋나는 홀 파, 설치 도움말의 기기 선택을 보완했다. [혼합 엔진 기록 백업 경로](qa/rollback-recovery.md)

후속 UX 페이지는 화면·상태 50개, 반응이 연결된 요소 105개이며 이번에 설정한 이동 71개의 목적지를 대조했다. Mac Chrome의 실제 재생에서 두 탭 충돌 화면이 표시되는 것을 확인했다. [Figma 후속 UX](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=72-223)

Mac Chrome에서 제공받은 스크린 카드 JPEG 한 장을 기기의 파일 선택 창으로 열었다. 18홀 파·상대타·총타와 전반 43타, 후반 37타, 합계 80타를 확인했다. 이 과정에서 이미지 이외의 파일을 선택하면 깨진 미리보기가 생기는 문제도 확인했다. 후속 수정은 열 수 없는 파일을 표시하고 기존 사진과 승인한 값을 보존한다. [카드와 디자인 검증 기록](qa/desktop-card-and-design-20261201.md)

## 11월 28일 후보 검증 이력

A01·A02·C01–C04·R01·R03의 구현과 단위 회귀를 반영했다. R04는 의존성 검사 미완료/고위험의 포장 차단을, R05는 빌드 시점 소스와 ZIP의 대조를 반영했다. 계산기·저장 형식·개인 데이터는 변경하지 않았다.

후보 단위·통합 65/65, TypeScript·정적 빌드·설정 검사 통과. 브라우저 시나리오 100개 수집은 실행 통과가 아니다. 전체 실행은 Chromium 권한 오류와 WebKit 프로세스 종료로 앱 조작 전에 실패했다. 별도 IAB에서는 합성4개 ID 복원·재열기·홈 복귀·백업 점수 보존을 직접 확인했다. Linux CI와 최신 의존성 취약점 조회도 별도 검증 대상이다. 최신 상세 판정은 TEST_MATRIX와 수정 기록을 따른다.

운영 소스의 과거 결과는 단위·통합48/48, Chromium/WebKit92/92다. 두 기존 origin의 공개 기능88/88과 자산·헤더·오프라인 검증도 과거 결과로 보존한다. 신규 notch-ave에는 동일 ZIP을 배포했다. 12월 1일 운영 주소에서 HTTP 자산 10개·홈 보안 헤더 4개·SW 캐시 버전 일치를 확인했다. 12월 1일 첫 Ubuntu 실행에서 공개 40/44와 Chromium·WebKit 오프라인 통과를 확인했고 기록 시험 기대값을 교정했다. 후속 실행은 [수정 후 검증 기록](https://github.com/andrew427dev/Notch/blob/audit/full-review-20261201/docs/qa/verification-after-fixes-20261201.md)을 따른다.

## 이전 후보의 작업 기록 · v015

1. 손상 기록 복구와 두 탭의 충돌을 수정했다. 마지막 저장값과 초안을 구분하고 재열기·JSON 검사를 추가했다.
2. 역순 정정 사본 복원·통계, 대형 이력 표시 성능, 개인 스크린 카드의 배경 처리·옵션 표시를 보완했다.
3. 실물 iPhone·Android의 설치·키보드·터치·오프라인 재실행·백업 복원·접근성과 실제 카드 종류별 OCR 정확도·메모리는 별도 검증한다.
4. v015의 ZIP과 명세를 [비공개 롤백 릴리스](https://github.com/andrew427dev/Notch/releases/tag/v015-notch-address)에서 재다운로드해 3개 파일의 해시와 내부 공개 자산 10개를 검증했다. 신규 릴리스는 엔진·ZIP·배포 ID·검증 실행 출처를 요구한다.
5. 당시 Figma UX 페이지의 화면·상태 36개에 손상 기록 복구와 충돌 선택이 포함됐다. 실제 수행한 CI·보호 설정과 남은 실물 검증은 [수정 후 검증 기록](https://github.com/andrew427dev/Notch/blob/audit/full-review-20261201/docs/qa/verification-after-fixes-20261201.md)을 따른다.

[GitHub 공식 기준](https://docs.github.com/en/billing/concepts/billing-cycles)에 따라 매월 1일 00:00 UTC(한국 오전 9시)에 새 월간 사용 기간이 시작된다. 12월 1일 오전 9시 이전 확인 때 계정에는 11월 사용 기간이 표시됐다. 실제 러너 가동 여부는 실행 기록을 기준으로 확인한다.

## 12월 3일 계획과 데이터 경계

12월 3일 사용자 요청으로 실기기 검증을 안정화의 마지막 단계로 옮겼다. 당시 계획은 [우선순위와 완료 조건](qa/followup-plan-20261203.md)에 보존한다. 현재 구현과 검증 결과는 이 문서의 첫 단락과 [로드맵](ROADMAP.md)을 우선한다.

추가 기능·디자인·UX 검토에서는 운영 ZIP의 독립 Chrome 화면(390×844/1360×900, 가상 2인·9홀 중 2홀), Figma 대표 6개 렌더와 치수, 18Birdies·Golfshot·Splitwise·Toss의 공식 자료를 확인했다. 현재 저장 상태·큰 조작부·인디고 브랜드는 유지하고 설정/룰/결과의 정보량을 정돈한다. 이전 구성 재사용·결과 공유·참가자 검색·사진 영역 편집을 신규 또는 개선안으로 제안했으며, 현재는 0.3.0에 구현하고 후보 회귀를 통과했다. [관찰·근거·B1–B8 완료 조건](qa/product-design-review-20261203.md)

12월 3일에는 위치 기록 없이 마지막 미입력 선수의 점수를 저장하면 다음 홀로 이동하고, 모든 홀 완료 시 첫 홀로 돌아오는 B1을 관찰했다. 0.3.0 후보에서는 개별 저장과 명시적 홀 이동을 분리했다. 운영 0.3.0에는 이 변경을 배포했으며 공개 주소의 후속 회귀까지 통과했다.

기존 origin과 notch-ave의 보관함은 별개다. 기존 주소에 보관된 개인 기록의 존재와 이전 여부는 미확인이다. 이전할 기록이 있는 경우 사용하던 주소에서 미저장 점수/사진을 먼저 저장한 후 JSON으로 옮긴다. 사진 원본·초안은 백업에 없으며 기존 사이트 데이터·설치본·개인 탭은 보존한다. IndexedDB golf-ledger와 schema 1을 유지한다.

현재 2–8명 개인전·동일 기기 저장·프리셋·기본 통계·로컬 사진 교정을 제공한다. 팀·여러 방 수합·다중 사용자 동기화는 후속 설계이며 현재 동작으로 표시하지 않는다. 이 문서의 작업 범위는 PWA 개발·유지보수다.

[수정 전 전체 현황과 배포/디자인 이력](https://github.com/andrew427dev/Notch/blob/f5618dfed809925acbf802b4775af17df6cabcd9/docs/PROJECT_STATUS.md)은 변경 당시의 기록으로 보존한다. 과거의 ‘현재’ 문구보다 이 문서를 우선한다.

## UI/UX 후보 갱신 · 2026-11-29

[24항목 구현·검증 대응표](qa/ux-improvements-20261129.md). 앱0.2.2 / 엔진2.1.0. 단위·통합69/69, 타입·정적 번들 통과. 브라우저112개는 수집만 완료했고 Chromium 실행은 권한 제한으로 중단됐다. 분리 IAB에서 저장 상태·오류·메뉴·결과 확정·프리셋·사진 승인·백업 동일파일 병합을 직접 확인했다. PR#3 개발 후보에 기존 유지보수와 UX 변경을 함께 검토할 수 있도록 갱신한다. main과 공개 배포는 갱신하지 않았다.

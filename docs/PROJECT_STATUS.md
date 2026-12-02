# Notch 개발 현황 · 2026-12-02

## 현재 운영본

| 대상 | 상태와 근거 |
|---|---|
| 운영 URL | https://notch-ave.pages.dev/ · Cloudflare notch |
| 운영 앱 / 엔진 | 0.2.7 / 2.1.1 |
| 운영 앱 소스 | `afbd9e9034842d687de591de959daf2d651c78bd` |
| 현재 배포 ID | [`c9e04260-6b13-497e-ab96-922c1fc1ecfe`](https://c9e04260.notch-ave.pages.dev/) |
| 배포 기록 | [PR #17](https://github.com/andrew427dev/Notch/pull/17) |
| 운영 검증 | 정식·고정 주소에서 Chromium·WebKit 기능 검사 236/236 통과. 오프라인 재방문, 점수 저장, JSON 백업 복원 통과. [운영 QA 기록](qa/release-0.2.7.md) |
| 병합 및 배포 | 12월 2일 프리셋 가져오기 초안 보호를 운영에 반영했다. [수정 PR #15](https://github.com/andrew427dev/Notch/pull/15) |

[v018 릴리스](releases/v018-notch-027.json) · [직전 v017](releases/v017-notch-026.json) · [v016](releases/v016-notch-025.json)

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

## 데이터와 후속 기능

기존 origin과 notch-ave의 보관함은 별개다. 실제 기록 이전은 미완료이며 사용하던 주소에서 미저장 점수/사진을 먼저 저장한 후 JSON으로 옮긴다. 사진 원본·초안은 백업에 없으며 기존 사이트 데이터·설치본·개인 탭은 보존한다. IndexedDB golf-ledger와 schema 1을 유지한다.

현재 2–8명 개인전·동일 기기 저장·프리셋·기본 통계·로컬 사진 교정을 제공한다. 팀·여러 방 수합·다중 사용자 동기화는 후속 설계이며 현재 동작으로 표시하지 않는다. 이 문서의 작업 범위는 PWA 개발·유지보수다.

[수정 전 전체 현황과 배포/디자인 이력](https://github.com/andrew427dev/Notch/blob/f5618dfed809925acbf802b4775af17df6cabcd9/docs/PROJECT_STATUS.md)은 변경 당시의 기록으로 보존한다. 과거의 ‘현재’ 문구보다 이 문서를 우선한다.

## UI/UX 후보 갱신 · 2026-11-29

[24항목 구현·검증 대응표](qa/ux-improvements-20261129.md). 앱0.2.2 / 엔진2.1.0. 단위·통합69/69, 타입·정적 번들 통과. 브라우저112개는 수집만 완료했고 Chromium 실행은 권한 제한으로 중단됐다. 분리 IAB에서 저장 상태·오류·메뉴·결과 확정·프리셋·사진 승인·백업 동일파일 병합을 직접 확인했다. PR#3 개발 후보에 기존 유지보수와 UX 변경을 함께 검토할 수 있도록 갱신한다. main과 공개 배포는 갱신하지 않았다.

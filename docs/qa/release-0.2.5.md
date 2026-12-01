# Notch 0.2.5 운영 검증 · 2026-12-01 KST

| 대상 | 확인한 결과 |
|---|---|
| 운영 | [Notch](https://notch-ave.pages.dev/) · 앱 0.2.5, 엔진 2.1.1, Cloudflare Pages 프로젝트 notch |
| 배포 소스 | [커밋 658b8d6](https://github.com/andrew427dev/Notch/commit/658b8d6725bfe59e8b278df4bb878f80c880870c) · 배포 ID `1cff4d57-e25e-4459-a11b-6edd293cfaaf` |
| CI 원본 | GitHub Actions artifact 15479381764의 SHA-256은 `4320083a2ae928e5eae4bdb9b93c3be3b7e43b7420a83dc5ceef0a782b3c1d3e`이다. [후보 원본 검사](https://github.com/andrew427dev/Notch/actions/runs/46628252124/attempts/1) |
| 업로드 ZIP | SHA-256 `0108aef3c4d70ce482a636fc7f3ef40ee791faded3c052fb79db2cd1bbc43baf` · ZIP의 공개 자산 10개와 설정 파일 1개의 해시를 재확인했다. [릴리스 명세](../releases/v016-notch-025.json) |
| 소스 검사 | 후보 검사 성공. [빌드 검증](https://github.com/andrew427dev/Notch/actions/runs/46628252124) 단위·통합 99/99, Chromium·WebKit 144/144, 혼합 버전 롤백 2/2. |
| 공개 HTTP | 2026-12-01T11:22:01.637Z 운영 주소와 [고정 배포 주소](https://1cff4d57.notch-ave.pages.dev/)에서 각각 공개 자산 10개의 SHA-256·MIME, 보안 헤더 4개, 서비스워커 캐시 버전을 확인했다. [두 주소의 응답 지문](evidence/v016-production-http.json) |
| 운영 브라우저 | 이 명세를 등록할 시점에는 v016 브라우저·오프라인 검사가 아직 끝나지 않았다. [최종 실행과 검증 결과](https://github.com/andrew427dev/Notch/releases/tag/v016-notch-025) |

프리셋이 사라진 초안과 과거 JSON에서 잘못 연결된 프리셋 출처를 처리한다. 룰·점수·확정 장부는 라운드의 스냅샷으로 보관한다. 코스·프리셋 다중 탭 편집, 사진 간 파 충돌 표시와 설치 도움말을 보완했다.

## 사진 교정 · 격리된 Mac에서 확인한 범위

검사한 앱 소스는 [`658b8d6`](https://github.com/andrew427dev/Notch/commit/658b8d6725bfe59e8b278df4bb878f80c880870c)이다. [비식별 측정값](evidence/v016-photo-local.json)

**실제 스크린 카드 1장.** 격리된 Mac Chrome의 OS 파일 선택 창에서 JPEG를 직접 선택했다. 앱의 OCR Worker가 읽은 파·파 대비 점수·총타는 각각 18/18이었다. 전반 43타와 후반 37타를 합산한 80타가 수기 정답과 일치했다. 승인 전에는 저장된 타수가 없었고, 승인 후 IndexedDB에서 라운드를 다시 열었을 때 다른 선수 칸은 미입력이었다. 별도로 합성 PDF를 제품 파일 입력에 전달했을 때 사진 미리보기 전에 거부했다.

**합성 사진 12장.** Mac Node에서 앱의 React 사진 교정 화면을 jsdom으로 구동하고 실제 OCR Worker를 worker_threads·네이티브 캔버스 어댑터로 실행했다. 12장 합계 422,670바이트에서 216셀 모두 정답 5타였고, 같은 사진을 다시 선택하면 중복을 표시했다. 새 13번째 사진은 거부하면서 기존 12장은 유지했다. 두 번째 사진 판독 중 취소했을 때 점수 적용 호출은 0회였고, 전체 판독 뒤 한 셀을 명시 승인했을 때 5타 한 건만 전달됐다. 이 시험은 적용 콜백까지 확인했다. IndexedDB 재열기는 위 실제 카드 시험에서 확인했다.

**파일 크기와 메모리.** 별도의 PNG 1장으로 정확히 16 MiB를 수용했고, 1바이트 초과 파일은 본문 조회와 디코딩 전에 거부했다. Worker 14개가 모두 종료됐고 생성한 object URL 40개가 모두 해제됐다. 25ms 간격으로 표본화한 데스크톱 시험 프로세스 전체의 최대 RSS는 1,303,838,720바이트(약 1,243 MiB)였다. 이 측정에는 Node·이미지 어댑터·시험 자료가 함께 들어가며, 실물 휴대전화의 메모리 한계와 16 MiB 사진 12장 동시 처리는 미검증이다.

## Figma와 실기기

후속 UX 페이지에서 50개 화면·상태 모두에 명시적인 반응이 있었다. 반응을 설정한 요소는 105개였으며, 이번에 검토한 연결 71개 중 71개가 지정한 목적지 또는 뒤로 동작과 일치했다. 편집 데이터에서 확인한 연결 수다. Mac Chrome의 실제 재생에서 두 탭 타수 충돌 화면이 표시되는 것까지 확인했다. [Figma 원본](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=72-223)

운영 v015에서 실행한 44건과 iOS 시뮬레이터 1건은 이전 빌드의 기록이다. 후보의 Android 쪽 검증은 Playwright 모바일 Chromium의 Pixel 7 프로필에서 실행했다. Android OS 에뮬레이터(AVD)는 미실행이다. 사용자가 현재 실물 휴대전화를 제공할 수 없다고 확인해 실물 iPhone·Android 검증은 출시 이후로 이관했다. 홈 화면 설치와 사진 선택, 기기 종료 뒤 오프라인 입력·재열기와 백업, 화면 읽기, 필드 종이 카드·다른 스크린 양식의 정확도가 후속 확인 대상이다. [실기기·사진 검증 절차](device-photo-checklist.md)

기존 엔진의 기록은 해당 버전으로 연다. 롤백 뒤 홈이 열리지 않으면 원래 브라우저의 새 탭에서 [백업 화면](https://notch-ave.pages.dev/#/backup)을 열어 원문 JSON을 확보한다. 기존 개인 기록의 주소 이전은 개별 확인 사항이다. [롤백 절차](rollback-recovery.md)

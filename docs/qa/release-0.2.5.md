# Notch 0.2.5 운영 검증 · 2026-12-01 KST

| 대상 | 확인한 결과 |
|---|---|
| 운영 | [Notch](https://notch-ave.pages.dev/) · 앱 0.2.5, 엔진 2.1.1, Cloudflare Pages 프로젝트 notch |
| 배포 소스 | [커밋 658b8d6](https://github.com/andrew427dev/Notch/commit/658b8d6725bfe59e8b278df4bb878f80c880870c) · 배포 ID `1cff4d57-e25e-4459-a11b-6edd293cfaaf` |
| CI 원본 | GitHub Actions artifact 15479381764의 SHA-256은 `4320083a2ae928e5eae4bdb9b93c3be3b7e43b7420a83dc5ceef0a782b3c1d3e`이다. [후보 원본 검사](https://github.com/andrew427dev/Notch/actions/runs/46628252124/attempts/1) |
| 업로드 ZIP | SHA-256 `0108aef3c4d70ce482a636fc7f3ef40ee791faded3c052fb79db2cd1bbc43baf` · ZIP의 공개 자산 10개와 설정 파일 1개의 해시를 재확인했다. [릴리스 명세](../releases/v016-notch-025.json) |
| 소스 검사 | 후보 검사 성공. [빌드 검증](https://github.com/andrew427dev/Notch/actions/runs/46628252124) 단위·통합 99/99, Chromium·WebKit 144/144, 혼합 버전 롤백 2/2. |
| main의 별도 브라우저 재검사 | v016 제품 코드 **143/144**, WebKit 1건 실패. 총타(Gross) 전환 직후 6 입력을 시도했지만 이전 파 기본값(E·4타)에서 한 타 증가한 5가 저장돼 기대값 7과 달랐고, 직전 입력 복구 단계에 도달하기 전에 종료됐다. [재검사·실패 근거](https://github.com/andrew427dev/Notch/actions/runs/46642341887/job/142624473919) |
| 공개 HTTP | 2026-12-01T11:22:01.637Z 운영 주소와 [고정 배포 주소](https://1cff4d57.notch-ave.pages.dev/)에서 각각 공개 자산 10개의 SHA-256·MIME, 보안 헤더 4개, 서비스워커 캐시 버전을 확인했다. [두 주소의 응답 지문](evidence/v016-production-http.json) |
| 선행 정식 주소 시험 | Chromium 47/47, WebKit 47/47로 94/94 통과. 두 엔진의 통신 차단 후 홈 재방문과 새 라운드 화면 진입도 확인했다. [정식 주소 회귀](https://github.com/andrew427dev/Notch/actions/runs/46636605494/job/142604641909) |
| 두 주소의 전체 회귀 | 정식·고정 배포 주소 각각 Chromium 47/47 + WebKit 47/47. **188/188 통과**. 두 주소의 WebKit에서 사진 교정과 결과 장부가 각각 `#/photo`와 `#/result`로 열렸다. 두 주소 × 두 엔진 모두 네트워크 차단을 확인한 뒤 홈 재방문과 새 라운드 화면 진입에 성공했다. [두 주소 운영 검사](https://github.com/andrew427dev/Notch/actions/runs/46642341758/job/142624464398) |
| 오프라인 점수·백업 왕복 | 정식 주소의 Chromium에서 1홀 [4, 5], 2홀 [3, 4]를 저장했다. 점수는 [+2, −2]였고 이후 14칸은 미입력이었다. 오프라인에서 다시 연 라운드와 독립된 보관함에 JSON으로 복원한 라운드가 일치했다. [두 주소 운영 검사](https://github.com/andrew427dev/Notch/actions/runs/46642341758/job/142624464398) |

앞선 양쪽 주소 검사에서는 정식 주소 오프라인 2홀의 입력 3타와 표시 4타가 달라 이후 검사를 건너뛰었다. 위 최종 검사는 홀·표기 전환 완료를 확인한 뒤 입력하고 각 검증을 독립 실행했다. 저장 지연 중 홀·점수 표기·화면을 전환할 때의 추가 입력을 보호하는 변경은 별도 0.2.6 후보다. [이전 검사](https://github.com/andrew427dev/Notch/actions/runs/46639350028/job/142614135567) · [0.2.6 후보 PR #11](https://github.com/andrew427dev/Notch/pull/11)

프리셋이 사라진 초안과 과거 JSON에서 잘못 연결된 프리셋 출처를 처리한다. 룰·점수·확정 장부는 라운드의 스냅샷으로 보관한다. 코스·프리셋 다중 탭 편집, 사진 간 파 충돌 표시와 설치 도움말을 보완했다.

## 사진 교정 · 격리된 Mac에서 확인한 범위

검사한 앱 소스는 [`658b8d6`](https://github.com/andrew427dev/Notch/commit/658b8d6725bfe59e8b278df4bb878f80c880870c)이다. [비식별 측정값](evidence/v016-photo-local.json)

**실제 스크린 카드 1장.** 격리된 Mac Chrome의 OS 파일 선택 창에서 JPEG를 직접 선택했다. 앱의 OCR Worker가 읽은 파·파 대비 점수·총타는 각각 18/18이었다. 전반 43타와 후반 37타를 합산한 80타가 수기 정답과 일치했다. 승인 전에는 저장된 타수가 없었고, 승인 후 IndexedDB에서 라운드를 다시 열었을 때 다른 선수 칸은 미입력이었다. 별도로 합성 PDF를 제품 파일 입력에 전달했을 때 사진 미리보기 전에 거부했다.

**합성 사진 12장.** Mac Node에서 앱의 React 사진 교정 화면을 jsdom으로 구동하고 실제 OCR Worker를 worker_threads·네이티브 캔버스 어댑터로 실행했다. 12장 합계 422,670바이트에서 216셀 모두 정답 5타였고, 같은 사진을 다시 선택하면 중복을 표시했다. 새 13번째 사진은 거부하면서 기존 12장은 유지했다. 두 번째 사진 판독 중 취소했을 때 점수 적용 호출은 0회였고, 전체 판독 뒤 한 셀을 명시 승인했을 때 5타 한 건만 전달됐다. 이 시험은 적용 콜백까지 확인했다. IndexedDB 재열기는 위 실제 카드 시험에서 확인했다.

**파일 크기와 메모리.** 별도의 PNG 1장으로 정확히 16 MiB를 수용했고, 1바이트 초과 파일은 본문 조회와 디코딩 전에 거부했다. Worker 14개가 모두 종료됐고 생성한 object URL 40개가 모두 해제됐다. 25ms 간격으로 표본화한 데스크톱 시험 프로세스 전체의 최대 RSS는 1,303,838,720바이트(약 1,243 MiB)였다. 이 측정에는 Node·이미지 어댑터·시험 자료가 함께 들어가며, 실물 휴대전화의 메모리 한계와 16 MiB 사진 12장 동시 처리는 미검증이다.

## Figma와 모바일 검증

후속 UX 페이지에서 50개 화면·상태 모두에 명시적인 반응이 있었다. 반응을 설정한 요소는 105개였으며, 이번에 검토한 연결 71개 중 71개가 지정한 목적지 또는 뒤로 동작과 일치했다. 편집 데이터에서 확인한 연결 수다. Mac Chrome의 실제 재생에서 두 탭 타수 충돌 화면이 표시되는 것까지 확인했다. [Figma 원본](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=72-223)

후보의 모바일 브라우저 시험은 Playwright의 Pixel 7(Chromium)·iPhone 13(WebKit) 프로필을 사용했다. 다음 설치 시험은 운영 주소에 접속한 OS 에뮬레이터에서 진행했다.

| 환경 | 관찰한 결과와 한계 |
| --- | --- |
| Android | Android 15(API 35), Pixel 6 프로필의 Google Play x86_64 AVD에서 Chrome 124.0.6367.219로 정식 주소를 열었다. Chrome의 설치 확인 및 OS의 홈 화면 추가를 진행하고 런처의 Notch 아이콘을 눌렀다. 운영 “나의 라운드”와 새 라운드 버튼이 standalone 창에 표시됐고 기존 일반 탭은 백그라운드였다. 새 WebAPK 패키지는 0개였다. 실행 전후 v016 서비스워커 지문도 일치했다. [Android 설치 시험](https://github.com/andrew427dev/Notch/actions/runs/46640373434) |
| iOS | iPhone 17 Pro 시뮬레이터, iOS 26.2에서 Safari 공유 메뉴와 홈 화면 추가 화면을 열었다. Add를 탭하기 직전 캡처에서는 폼이 비어 있고 버튼이 회색이었다. 이후 이름·URL·웹 앱으로 열기 옵션과 활성 버튼이 나타났지만 8초 뒤에도 폼이 남았고 WebClips 폴더에서 생성된 항목은 0개였다. 이 실행에서는 설치·독립 실행을 확인하지 못했다. 실행 전후 서비스워커 해시는 v016과 일치했다. [iOS 설치 시험](https://github.com/andrew427dev/Notch/actions/runs/46636146041/job/142603037148) 후속 통합 시험에서는 준비된 Add를 누른 뒤 폼이 닫혔고, 운영 URL의 Notch WebClip 1개(FullScreen=true)가 생성됐다. SpringBoard의 아이콘을 눌러 com.apple.webapp의 WebView가 열렸다. 25초 안에 “새 라운드” 버튼을 찾지 못했고 당시 접근성 트리는 IsPageLoaded=false였다. 종료 후 회수된 화면에서는 Safari 주소창 없는 “나의 라운드”와 “새 라운드” 버튼까지 확인했다. 해당 버튼을 눌러 라운드를 여는 단언은 수행되지 않았고 XCTest는 0/1이었다. [통합 iOS 시험](https://github.com/andrew427dev/Notch/actions/runs/46641372540/job/142621107540) |

실물 iPhone·Android를 확보하지 못해 홈 화면 설치, 키보드·터치, VoiceOver·TalkBack, 기기 종료 후 오프라인 입력·백업 복원은 출시 후 점검으로 남겼다. 필드 종이 카드와 다른 스크린 양식의 정확도도 후속 검증 대상이다. [실기기·사진 검증 절차](device-photo-checklist.md)

기존 엔진의 기록은 해당 버전으로 연다. 롤백 뒤 홈이 열리지 않으면 원래 브라우저의 새 탭에서 [백업 화면](https://notch-ave.pages.dev/#/backup)을 열어 원문 JSON을 확보한다. 기존 개인 기록의 주소 이전은 개별 확인 사항이다. [롤백 절차](rollback-recovery.md)

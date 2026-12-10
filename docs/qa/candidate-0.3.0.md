# Notch 0.3.0 후보 검증 · 2026-12-11

0.3.0 기능 구현과 후보 검증을 마치고 [PR #26](https://github.com/andrew427dev/Notch/pull/26)을 병합했다. **이 기록은 배포 전 후보의 완료 근거다. 작성 중 운영도 0.3.0으로 전환됐고, 후속 배포 검증은 [0.3.0 운영 기록](release-0.3.0.md)에서 별도로 관리한다.** 후보 통과만으로 공개 회귀·최종 발행 완료를 뜻하지 않는다.

| 항목 | 확인한 결과 |
|---|---|
| 검증·빌드 소스 | `04f8db1fd04ef57f9b532f66b37392f75e199794` |
| main 병합 | `2991162dfe8877de499e04f051683d532ac0fecf` |
| 앱 / 엔진 / 저장 스키마 | 0.3.0 / 2.1.1 / IndexedDB 1 |
| 후보 workflow | [48579111480](https://github.com/andrew427dev/Notch/actions/runs/48579111480), completed/success, 필수 PR gate 통과 |
| 단위·통합 / 브라우저 / 구버전 복구 | 137/137 · Chromium/WebKit 242/242 · 2/2, 실패·건너뜀 0 |
| 의존성 조회 | 완료, 보고된 취약점 0건 |
| 보존·규모 workflow | [48579111688](https://github.com/andrew427dev/Notch/actions/runs/48579111688), completed/success. 업데이트 2쌍·강제 종료 4상황·규모 6사례 통과 |
| CI 원본 artifact | `16421333536`, 외부 ZIP SHA256 `8631da592801eb28e2ab71f225e12ab253af5a9adb3143c9adb0d5d9fce99f7e` |
| 업로드할 앱 ZIP | SHA256 `8573fe79a56a9c939a29cde01fd3e61c7ef28ed24ad39e185a9d6a3cc9787add` |
| 서비스워커 캐시 | `golf-ledger-50074f83e8061e26` |
| 배포 전 보관 | GitHub `v020-notch-030` draft, 후보 원본 3파일 재다운로드 해시 일치. 정식 발행 전이며 운영 검증 증거는 아직 없음 |

[원본 빌드 명세](evidence/candidate-build-04f8db1.json) · [후보 검증 JSON](evidence/candidate-validation-04f8db1.json) · [초안 보관 3파일 대조](evidence/candidate-draft-archive-04f8db1.json) · [보존·성능](preservation-performance-20261210.md)

빌드 명세의 `validation.status=pending`은 생성 당시 원본을 유지한 것이다. 후속 실제 통과는 별도의 후보 검증 JSON에 기록되어 있다. 병합 SHA로 원본 빌드 소스를 바꾸거나 로컬 재빌드 ZIP으로 대체하지 않는다.

## 수정과 실제 검증 범위

개별 점수 저장 후 현재 홀 유지, 코스·선수·핸디·룰 구성 재사용, 선수별 정산과 익명 텍스트/PNG 공유, 설정 정보 정돈, 기록 필터·페이지 분할, 사진 처리 한도·취소·키보드 영역 편집, 저장 내용 기준 백업 최신성 표시를 반영했다. 저장·초안·경로 이벤트를 세 hook으로 분리했다. [구현 대응표](followup-implementation-20261210.md)

WebKit의 긴 native select가 문서 너비를 넓히던 세 사례는 해당 선택 상자의 외형과 화살표만 보완했고, 기존 너비 단언을 유지한 최종 회귀에서 통과했다. cb70 단계의 241/242 중 남은 한 건은 저장 중 편집 제목을 완료 카드로 오인한 시험 대기 조건이었다. `#/presets`와 저장된 H3 카드를 확인하도록 두 시험의 같은 조건을 수정한 04f8에서 전체 242개를 통과했다. 이전 실패 이력은 [구현 기록](followup-implementation-20261210.md)에 유지한다.

[Figma·캡처 대조](design-matrix-20261210.md)는 기존 50화면 검토, 최종 53상태·105연결 대조와 cb70 앱 캡처 50장의 범위를 구분한다. cb70과 04f8의 앱 자산 해시는 같으며 최종 캡처를 다시 전부 시각 검토한 것으로 표시하지 않는다. [실제 키보드·확대](keyboard-zoom-20261210.md)는 Mac Chrome의 일부 경로에 한정한다.

## 운영 반영과 남은 범위

00:40 KST의 [운영 HTTP 재검](evidence/production-http-20261211-before-030.json)은 정식·고정 주소가 여전히 v019의 각 10개 자산·4개 보안 헤더·서비스워커 캐시와 일치함을 확인했다. 이것은 0.2.8에 대한 검사다.

Cloudflare 로그인 확인 뒤 활성 Chrome 화면이 반복해서 바뀌어 이 세션의 브라우저 조작을 중단했다. 이후 별도 프로젝트 작업에서 [PR #28](https://github.com/andrew427dev/Notch/pull/28)로 실제 배포 명세가 반영됐고, 정식 주소의 자산이 0.3.0으로 전환된 것을 HTTP로 확인했다. [두 주소 HTTP 대조](evidence/v020-http-root-20261211.json)도 후보와 일치한다. 중복 업로드하지 않는다. 이후 공개 브라우저372/372·오프라인·독립 백업 복원 및 릴리스6파일 생성·발행·재다운로드 대조를 완료했다. 최종 근거는 [운영 기록](release-0.3.0.md)을 따른다. 위 초안3파일의 관찰 시점과 최종6파일 발행 시점은 구분한다.

추가 실사진 표본, 실제 사진 셀 승인 키보드 경로의 추가 확인, 실물 iOS/Android의 설치·터치·가상 키보드·화면 읽기·메모리는 미완료다. 합성 OCR의 기울기와 일부 잘림 결과를 다양한 실제 카드 정확도로 일반화하지 않는다. 실기기는 사용자 지시대로 마지막 단계다. GPS·SNS·송금·계정/클라우드·팀/여러 방은 차기 범위다.

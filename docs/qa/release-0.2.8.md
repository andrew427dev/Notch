# Notch 0.2.8 운영 검증

2026년 12월 3일 Cloudflare Pages에 0.2.8을 배포했다. 백업 최신 데이터, 코스 변경 중 타수 초안, 특수 이름의 초안 복원, 공개 검사 실행 조건, 현지 날짜 파일명을 보완했다. [운영 앱](https://notch-ave.pages.dev/#/help) · [고정 배포](https://20e27405.notch-ave.pages.dev/#/help) · [릴리스 명세](../releases/v019-notch-028.json) · [수정 근거](data-preservation-20261203.md)

| 대상 | 결과 |
|---|---|
| 배포 소스 | `ee55392d259dc8d8c5452d3a827b819bc5db265f`, 엔진 2.1.1 |
| 후보 CI | 단위·통합 104/104, Chromium·WebKit 182/182, 이전 앱 백업 복원 2/2, 의존성 취약점 0건. [검증·포장](https://github.com/andrew427dev/Notch/actions/runs/47033641411/job/144004467309) |
| 병합 후 CI | main `61110c6`에서 104/104·182/182·이전 앱 복원 2/2 재통과. [실행](https://github.com/andrew427dev/Notch/actions/runs/47035517302) |
| 병합 | [PR #20](https://github.com/andrew427dev/Notch/pull/20), main `61110c63764c6d7518ac992a0c81f209fb994919` |
| 운영 배포 | `20e27405-b537-48ff-bec0-02039db2b916`. CI에서 검증·포장한 ZIP을 Production에 Direct Upload |
| 공개 파일·헤더 | 통과. 12월 3일 13:30 KST에 두 주소의 각 자산 10개 SHA-256·MIME, 보안 헤더 4개, SW 캐시가 명세와 일치 |
| 공개 기능 | 264/264 통과. 두 주소 Chromium·WebKit, 신규 백업·타수 초안 회귀 포함. 12.3분, 12월 3일 13:48:37 KST 완료. [공개 실행](https://github.com/andrew427dev/Notch/actions/runs/47036265579/job/144013119546) |
| 오프라인·복원 | 통과. 두 주소 Chromium·WebKit 재방문·오프라인 재실행. 정식 주소에서 총타 `[[4,5],[3,4]]`, 나머지 14개 선수·홀 셀 미입력, 순포인트 `[2,-2]`를 확인하고 별도 보관함 복원 결과가 일치했다. [검사 결과](https://github.com/andrew427dev/Notch/actions/runs/47036265579/job/144013119546) |

운영 ZIP·빌드 명세·v019 릴리스 명세·HTTP 결과·CI 요약 5개를 비공개 GitHub 릴리스에 보관했다. 각 첨부를 다시 내려받아 원본과 SHA-256이 일치함을 확인했다. [v019 보관본](https://github.com/andrew427dev/Notch/releases/tag/v019-notch-028)

실제 Mac Chrome의 도움말에서 온라인 새로고침 후 0.2.7→0.2.8 표시를 확인했다. 이 관찰은 실제 v018 ZIP에서 준비한 기록·초안이 v019 업데이트 후에도 유지되고 오프라인에서 재열리는지 확인하는 전체 업그레이드 시험을 대신하지 않는다. 해당 보존 시험은 후속 항목이다.

실물 기기·추가 실사진·전체 Figma 시각 대조의 범위는 [기기 체크리스트](device-photo-checklist.md)와 [설계 기록](desktop-card-and-design-20261201.md)을 따른다. 직전 운영의 결과는 [0.2.7 QA](release-0.2.7.md)에 보존했다.

# Notch 0.2.8 운영 검증

2026년 12월 3일 Cloudflare Pages에 0.2.8을 배포했다. 백업 최신 데이터, 코스 변경 중 타수 초안, 특수 이름의 초안 복원, 공개 검사 실행 조건, 현지 날짜 파일명을 보완했다. [운영 앱](https://notch-ave.pages.dev/#/help) · [고정 배포](https://20e27405.notch-ave.pages.dev/#/help) · [릴리스 명세](../releases/v019-notch-028.json) · [수정 근거](data-preservation-20261203.md)

| 대상 | 결과 |
|---|---|
| 배포 소스 | `ee55392d259dc8d8c5452d3a827b819bc5db265f`, 엔진 2.1.1 |
| 후보 CI | 단위·통합 104/104, Chromium·WebKit 182/182, 이전 앱 백업 복원 2/2, 의존성 취약점 0건. [검증·포장](https://github.com/andrew427dev/Notch/actions/runs/47033641411/job/144004467309) |
| 병합 | [PR #20](https://github.com/andrew427dev/Notch/pull/20), main `61110c63764c6d7518ac992a0c81f209fb994919` |
| 운영 배포 | `20e27405-b537-48ff-bec0-02039db2b916`. CI에서 검증·포장한 ZIP을 Production에 Direct Upload |
| 공개 파일·헤더 | 통과. 12월 3일 13:30 KST에 두 주소의 각 자산 10개 SHA-256·MIME, 보안 헤더 4개, SW 캐시가 명세와 일치 |
| 공개 기능 | 264개 검사 대기. 두 주소에서 Chromium·WebKit으로 신규 회귀를 포함해 실행 |
| 오프라인·복원 | 대기. 두 주소의 오프라인 재실행과 독립 JSON 복원 검증 |

공개 검사 결과는 이 표에 실제 실행 링크와 함께 갱신한다. 실물 기기·추가 실사진·전체 Figma 시각 대조의 범위는 [기기 체크리스트](device-photo-checklist.md)와 [설계 기록](desktop-card-and-design-20261201.md)을 따른다. 직전 운영의 결과는 [0.2.7 QA](release-0.2.7.md)에 보존했다.

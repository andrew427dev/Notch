# Notch 0.2.7 운영 검증

2026년 12월 2일 Cloudflare Pages에 0.2.7을 배포했다. 운영 주소와 고정 주소의 설치·도움말에 ‘0.2.7 · 프리셋 가져오기 초안 보호’가 표시됐다. [운영 앱](https://notch-ave.pages.dev/#/help) · [고정 배포](https://c9e04260.notch-ave.pages.dev/#/help) · [릴리스 명세](../releases/v018-notch-027.json)

| 대상 | 결과 |
|---|---|
| 배포한 소스 `afbd9e9` | 단위·통합 101개, 브라우저 164개, 이전 버전 백업 복구 2개 통과. [빌드 결과](https://github.com/andrew427dev/Notch/actions/runs/46685253453) |
| 배포 파일 | 두 주소 모두 공개 파일 10개의 SHA-256 및 보안 헤더 4개를 확인했다. [운영 검사](https://github.com/andrew427dev/Notch/actions/runs/46819109548/job/143248082141) |
| 기능 | 두 주소에서 Chromium·WebKit으로 236개 검사 통과. 프리셋 파일 재선택, 취소, 화면 이동 중 늦게 끝난 읽기로 인한 초안 손실을 검사했다. [브라우저 검사](https://github.com/andrew427dev/Notch/actions/runs/46819109548/job/143248082141) |
| 오프라인·복원 | 두 주소에서 Chromium·WebKit으로 오프라인 재실행을 확인했다. 운영 주소에서는 오프라인 점수 저장과 별도 브라우저 컨텍스트의 JSON 백업 복원을 확인했다. [검사 로그](https://github.com/andrew427dev/Notch/actions/runs/46819109548/job/143248082141) |

직전 버전 0.2.6의 공개 검사는 212개 모두 통과했다. [0.2.6 검사](https://github.com/andrew427dev/Notch/actions/runs/46785377218) · [비공개 릴리스 초안의 복구용 파일](https://github.com/andrew427dev/Notch/releases/tag/untagged-4796f2cbb53c11377cbf)

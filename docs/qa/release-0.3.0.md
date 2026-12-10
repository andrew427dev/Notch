# Notch 0.3.0 운영 검증 · 2026-12-11

**0.3.0 운영 배포, 공개 회귀372/372, 오프라인·독립 복원, 최종6파일 릴리스 발행·재다운로드 대조를 완료했다.** 실물 기기는 사용자 지시대로 마지막 검증 단계다.

| 항목 | 실제 근거 |
|---|---|
| 운영 / 고정 주소 | https://notch-ave.pages.dev/ · https://be8af3c0.notch-ave.pages.dev/ |
| Cloudflare 배포 ID | `be8af3c0-3264-412f-9452-c2b1ee32f865` |
| 배포 명세 | [v020-notch-030](../releases/v020-notch-030.json), [PR #28](https://github.com/andrew427dev/Notch/pull/28), main `e95a65c6f49e581d844138534a888faa0bae2302` |
| 앱 / 엔진 / 저장 스키마 | 0.3.0 / 2.1.1 / IndexedDB 1 |
| 원본 후보 소스 | `04f8db1fd04ef57f9b532f66b37392f75e199794` |
| 원본 앱 ZIP SHA256 | `8573fe79a56a9c939a29cde01fd3e61c7ef28ed24ad39e185a9d6a3cc9787add` |
| 후보 회귀 | [48579111480](https://github.com/andrew427dev/Notch/actions/runs/48579111480), 단위137/137·브라우저242/242·구버전복원2/2·의존성 취약점0 |
| 보존·규모 | [48579111688](https://github.com/andrew427dev/Notch/actions/runs/48579111688), 업데이트2쌍·강제종료4상황·규모6사례 통과 |
| 독립 HTTP 대조 | [두 주소 원본 결과](evidence/v020-http-root-20261211.json), 각10자산 SHA256/MIME·4보안헤더·SW캐시 일치 |
| 공개 workflow | [48584142446/attempts/2](https://github.com/andrew427dev/Notch/actions/runs/48584142446/attempts/2), job149296761606, completed/success. 372/372(13.1분)·HTTP·메뉴·양 엔진 오프라인·정식 주소 점수/독립 복원 통과 |
| 보관 | [v020 정식 릴리스](https://github.com/andrew427dev/Notch/releases/tag/v020-notch-030)의 최종6파일 발행·재다운로드 SHA256 전부 일치. 태그는 원본04f8db1 commit을 가리킴 |

배포 명세는 별도 프로젝트 작업에서 PR #28로 반영됐다. 이 세션은 브라우저 조작 충돌을 관찰한 뒤 업로드하지 않았으며, 해당 명세와 실제 공개 자산을 독립 대조했다. 빌드 source와 앱 ZIP은 PR #26의 검증된 원본과 같다. 이전 v019 고정 배포와 개인 기록 origin·저장 스키마는 유지한다.

## 배포 전환 중 검사 이력

[48583093139](https://github.com/andrew427dev/Notch/actions/runs/48583093139)은 v019 명세로 시작했다. 00:39:56 KST HTTP는 0.2.8과 일치했으나 00:41:34에 별도 오프라인 점수 검사가 `caches.has(v019 캐시)`에서 expected true / received false로 실패했다. 이후 v020 공개 실행으로 취소됐다. 이 세션의 독립 HTTP도 00:40에는 v019와 일치했고 00:44에는 index.html 불일치를 기록한 뒤, 후속 확인에서 v020의10자산·헤더·캐시 일치를 확인했다. 구명세로 진행하던 검사가 운영 전환과 겹친 기록이며 0.3.0의 공개 회귀 실패나 완료로 환산하지 않는다.

## 첫 공개 회귀와 재실행

[1차 공개 실행](https://github.com/andrew427dev/Notch/actions/runs/48584142446/attempts/1)은 HTTP·메뉴·양 엔진 오프라인 재열기·정식 주소 오프라인 점수와 독립 복원 단계를 통과했다. 전체 회귀는 **371/372**였고 정식 주소 Chromium의 기록 검색 검사 한 건이 `browser.newContext`에서 `Target page, context or browser has been closed`로 실패했다. 프로세스 로그에 `signal 11 SEGV_MAPERR`가 있으며 해당 테스트의 앱 이동 전에 실패했다. [실패 요약](evidence/published-first-attempt-20261211.json)을 남겼다. 이 부분 통과를 공개 검증 완료로 처리하지 않는다.

같은 명세·앱·검사의 **재실행2에서372/372를 통과했다.** 이미 재실행이 시작된 상태에서 중복 요청은 GitHub가 거부했으므로 추가 실행을 생성하지 않았다. 테스트 재시도 옵션·시간 제한·앱 코드는 바꾸지 않았다. 성공한 artifact16425193248은 같은 이름의 1차 artifact와 구분하여 ID로 내려받았고, 바깥 ZIP SHA256 `fe1577d4c46ec1ecc5c84f74e11b4ba28390479544e945fdfdecd7cc01047f7d`를 대조했다. 정식 주소 오프라인 점수 `[[4,5],[3,4]]`, 미래 미입력14셀, 순포인트 `[2,-2]`, 오프라인 재열기와 독립 JSON 복원 일치를 확인했다.

## 릴리스 보관 완료

원본 후보 ZIP·빌드 명세·후보 검증, v020 명세, 성공한 공개 실행의 HTTP 결과를 `release-completion.mjs`로 연결했다. 실제 원격 실행의 성공·소스·명세 선택·파일 해시를 검사한 [완료 근거](evidence/v020-release-completion.json)와 [공개 HTTP 원본](evidence/v020-published-http.json)을 남겼다. 빌드 명세의 생성 당시 pending은 원본 그대로 보존하며 실제 통과는 별도 후보/릴리스 검증 파일로 증명한다.

2026-12-11 01:20 KST에 [정식 릴리스](https://github.com/andrew427dev/Notch/releases/tag/v020-notch-030)의 다음6파일을 다시 내려받아 SHA256이 모두 일치함을 확인했다. [재다운로드 대조](evidence/v020-archive-verification.json). 태그 target은 배포 원본 `04f8db1fd04ef57f9b532f66b37392f75e199794` commit과 일치한다.

1. `notch-pages.zip`
2. `build-manifest.json`
3. `candidate-validation.json`
4. `v020-notch-030.json`
5. `published-http.json`
6. `release-completion.json`

CI 전용 PR #29의 source4cdc954와 main a3cc7c0은 검증된 후보 재사용을 보완한다. 단위141/141·브라우저242/242·롤백2/2와 실제 main 재사용을 통과했다. [재사용 근거](evidence/ci-reuse-20261211.json). 이 변경으로 위04f8db1 원본 ZIP이나 운영 앱 자산을 교체하지 않았다.

## 남은 별도 검증

[후보 상세](candidate-0.3.0.md), [디자인 대조](design-matrix-20261210.md), [실제 데스크톱 키보드](keyboard-zoom-20261210.md), [사진 측정](photo-followup-20261210.md)의 범위와 한계는 그대로 유지한다. 실물 iOS/Android·추가 실사진·모바일 화면 읽기·메모리 검증은 미완료다.

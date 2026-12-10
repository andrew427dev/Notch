# Notch 0.3.0 운영 검증 · 2026-12-11

운영 주소에 0.3.0이 반영됐고 정식·고정 주소의 HTTP 자산 대조를 통과했다. **공개 브라우저 회귀와 최종 릴리스 보관 검증은 진행 중**이다. 실물 기기는 마지막 검증 단계다.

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
| 공개 workflow | [48584142446](https://github.com/andrew427dev/Notch/actions/runs/48584142446), v020 명세 대상 실행 중 |
| 보관 | 후보 원본3파일 draft 재다운로드 해시 일치. 운영 완료 근거를 포함한 최종6파일 발행·재다운로드는 아직 미완료 |

배포 명세는 별도 프로젝트 작업에서 PR #28로 반영됐다. 이 세션은 브라우저 조작 충돌을 관찰한 뒤 업로드하지 않았으며, 해당 명세와 실제 공개 자산을 독립 대조했다. 빌드 source와 앱 ZIP은 PR #26의 검증된 원본과 같다. 이전 v019 고정 배포와 개인 기록 origin·저장 스키마는 유지한다.

## 배포 전환 중 검사 이력

[48583093139](https://github.com/andrew427dev/Notch/actions/runs/48583093139)은 v019 명세로 시작했다. 00:39:56 KST HTTP는 0.2.8과 일치했으나 00:41:34에 별도 오프라인 점수 검사가 `caches.has(v019 캐시)`에서 expected true / received false로 실패했다. 이후 v020 공개 실행으로 취소됐다. 이 세션의 독립 HTTP도 00:40에는 v019와 일치했고 00:44에는 index.html 불일치를 기록한 뒤, 후속 확인에서 v020의10자산·헤더·캐시 일치를 확인했다. 구명세로 진행하던 검사가 운영 전환과 겹친 기록이며 0.3.0의 공개 회귀 실패나 완료로 환산하지 않는다.

## 완료 전 남은 단계

1. v020 공개 workflow 전체 성공 확인: 양 주소 Chromium/WebKit 회귀, 오프라인 재열기, 정식 주소 오프라인 점수·독립 백업 복원.
2. 원본 후보 ZIP/명세/후보검증과 v020 명세·공개HTTP·성공한 공개run을 `release-completion.mjs`로 연결.
3. GitHub v020 draft에 최종6파일을 보관·발행하고 모두 다시 내려받아 해시 대조.
4. 실제 완료 수치와 링크로 현황 문서를 마감하고 작업 폴더 동기화.

[후보 상세](candidate-0.3.0.md), [디자인 대조](design-matrix-20261210.md), [실제 데스크톱 키보드](keyboard-zoom-20261210.md), [사진 측정](photo-followup-20261210.md)의 범위와 한계는 그대로 유지한다. 실물 iOS/Android·추가 실사진·모바일 화면 읽기·메모리 검증은 미완료다.

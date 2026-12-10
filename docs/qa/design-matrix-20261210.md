# Notch 디자인·접근성 대응표 · 2026-12-10

## 범위와 판정

기존 UX 페이지 `72:223`의 **50개 화면**을 모두 목록화하고 **105개 프로토타입 연결**을 조사했다. 모든 NAVIGATE_TO 대상은 해당 50개 화면 안에 존재한다. 구조·연결의 유효성 확인은 전체 프로토타입을 사용자처럼 재생하거나 모든 상태의 실제 앱을 시각적으로 대조한 결과와 다르다.

기존 Figma 본문 1,164개에 대해 불투명 단색 조상 배경과 글자색의 대비를 계산했다. 측정 대상에서 기준 미달 0개, 최소 4.86:1이며 반투명/지원 외 조건 2개는 계산에서 제외했다. 겹친 형제 레이어·사진 배경·초점·스크린리더를 이 계산으로 검증했다고 보지 않는다. 기존 UI 자체를 전부 접근성 인증한 결과가 아니다.

[구조·연결·대비 및 변경 노드 JSON](evidence/design-matrix-20261210.json)에 범위와 제외 조건을 남겼다. 이 수치는 대표 노드 문구 수정 **이전** 색상 조사이며 이번 수정에서 색상은 바꾸지 않았다.

## 이번 구현

- 설정을 같은 페이지의 코스 / 선수 / 룰 3개 섹션으로 나누고, 상단 실시간 요약과 키보드로 이동하는 버튼을 추가했다. 시작 버튼 가까이에도 코스·인원·홀·게임·총타/네트 기준을 확인할 수 있다.
- 설정 오류 후 첫 잘못된 필드로 초점을 이동한다. 접힌 홀 설정 안의 오류는 섹션을 열고 이동한다. Field는 기존 id와 설명 연결을 유지하고 오류와 힌트를 함께 읽을 수 있다.
- 배판·후핸디·보너스·0을 포함한 한도·환산·스킨스 동점의 실제 적용 내용을 간편 화면에서도 표시한다. 계산 예시는 기본 접힘으로 바꾸며, 마지막 게임 하나의 의미 없는 제외 버튼은 숨긴다.
- 과거 프리셋 v1을 재사용한 설정에서 최신 v2가 적용된 것처럼 보이지 않는다. 현재 버전은 별도 보존 옵션으로 표시하고, 최신 룰로 바꾸는 것은 명시적으로 선택한 경우에만 한다.
- 홈의 빈 최근 기록은 제목과 빈 영역 대신 짧은 한 문장으로 표시한다. 기존 데이터/룰을 삭제하지 않는다.
- 화면 폭 640/320px는 1280px 화면의 200%/400% 확대 시 **레이아웃 너비와 같은 조건**으로 회귀를 작성했다. 실제 브라우저 메뉴 확대·가상 키보드·VoiceOver/TalkBack의 검증 완료와 동일시하지 않는다.

앱 색상은 기존 토큰을 재사용했다. 소스의 단색 조합 대비는 밝은 테마 본문 15.54, 보조 6.91, 보조/틴트 5.58, 주 버튼 6.02, 오류 6.81:1이며, 어두운 테마는 각각 14.30 / 8.49 / 6.41 / 8.49 / 7.85:1이다. 이는 지정한 10개 토큰 조합이며 모든 합성/상태의 자동 검사는 아니다.

## 대표 Figma 갱신

설정 `74:605`에 코스·선수·룰 번호/의미, 간편 룰 `74:645`에 적용 중인 규칙과 기본 접힘 예시, 입력 `74:231`에 미입력 3명 파 채움의 명시 문구, 결과 `74:753`에 양수 부호·순포인트·받을 방향과 피연산자 의미를 반영했다. 기존 컴포넌트 인스턴스·글꼴·색상과 105개 연결은 보존했고 확정 페이지나 기존 상태를 삭제하지 않았다.

네 화면을 렌더해 해당 문구와 줄바꿈을 직접 확인했다. 원래 한국어는 Noto Sans KR, 기존 ± 글리프는 Inter이다. 새 컴포넌트를 이미지로 평탄화하지 않았고 새 시안/새 이미지를 만들지 않았다. 전체 50개가 후보 앱과 픽셀 단위로 동기화됐다는 뜻은 아니다. Figma 입력 카드 높이, 결과 표의 열 제목, 새 구성 재사용/공유/사진 조절기의 별도 모든 상태 시안은 통합 화면의 추가 대조 대상이다.

## 50개 상태 대응

각 회귀 이름은 `e2e/<이름>.spec.ts`를 뜻한다. 이 표의 이름은 **관련 검사 위치**이며 이 문서만으로 해당 실행이 통과했다고 표시하지 않는다. 정확한 통합 실행 결과는 후보 QA 기록을 따른다. 화면 크기는 조사 시점 Figma 프레임 크기이며, 앱의 반응형 고정 규격이 아니다.

| 노드 | 상태 | 설계 크기·테마 | 앱 경로 | 기대 동작 | 관련 회귀 | 차이와 처리 |
|---|---|---|---|---|---|---|
| [74:231](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=74-231) | Live / Saved / 4 players / 390 | 390×1074 · 기본 라이트 | `#/live/{id}` | 편집 위치 유지, 미입력·파·초안·저장 오류·충돌 구분 | deep-input, input-position, round-write, concurrent-editors, score-course-conflict | B1 CTA/이동 정책 갱신. 시안 고정 인원·높이는 앱 반응형과 의도된 차이 |
| [74:297](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=74-297) | Live / Editing / 4 players / 390 | 390×1066 · 기본 라이트 | `#/live/{id}` | 편집 위치 유지, 미입력·파·초안·저장 오류·충돌 구분 | deep-input, input-position, round-write, concurrent-editors, score-course-conflict | B1 CTA/이동 정책 갱신. 시안 고정 인원·높이는 앱 반응형과 의도된 차이 |
| [74:363](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=74-363) | Live / Error / 4 players / 390 | 390×1101 · 기본 라이트 | `#/live/{id}` | 편집 위치 유지, 미입력·파·초안·저장 오류·충돌 구분 | deep-input, input-position, round-write, concurrent-editors, score-course-conflict | B1 CTA/이동 정책 갱신. 시안 고정 인원·높이는 앱 반응형과 의도된 차이 |
| [74:429](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=74-429) | Live / Empty / 8 players / 390 | 390×844 · 기본 라이트 | `#/live/{id}` | 편집 위치 유지, 미입력·파·초안·저장 오류·충돌 구분 | deep-input, input-position, round-write, concurrent-editors, score-course-conflict | B1 CTA/이동 정책 갱신. 시안 고정 인원·높이는 앱 반응형과 의도된 차이 |
| [74:539](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=74-539) | Live / Empty / 4 players / 320 | 320×568 · 기본 라이트 | `#/live/{id}` | 편집 위치 유지, 미입력·파·초안·저장 오류·충돌 구분 | deep-input, input-position, round-write, concurrent-editors, score-course-conflict | B1 CTA/이동 정책 갱신. 시안 고정 인원·높이는 앱 반응형과 의도된 차이 |
| [74:605](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=74-605) | Setup / Course players rules | 390×930 · 기본 라이트 | `#/setup` | 코스·선수·룰 요약, 초안 보존, 이미 시작한 기록 중복 생성 방지 | setup-design, ux-release, ux-improvements | B5 3개 섹션·이동 버튼·오류 초점·프리셋 구버전 표시 추가 |
| [74:645](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=74-645) | Builder / Simple with live summary | 390×1018 · 기본 라이트 | `#/builder` | 간편/고급 전환에도 적용 규칙 보임, 계산 예시 펼치기, 초안 보존 | setup-design, preset-import-race, preset-recovery | B5/B8 요약과 접힘 반영. 최종 게임 1개 제외 버튼 숨김 |
| [74:683](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=74-683) | Builder / Advanced relevant conditions | 390×844 · 기본 라이트 | `#/builder` | 간편/고급 전환에도 적용 규칙 보임, 계산 예시 펼치기, 초안 보존 | setup-design, preset-import-race, preset-recovery | B5/B8 요약과 접힘 반영. 최종 게임 1개 제외 버튼 숨김 |
| [74:711](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=74-711) | Presets / Compact library | 390×878 · 기본 라이트 | `#/presets` | 기본/저장 룰, 파일 검증·취소, 명시 선택으로 시작 | preset-recovery, preset-import-race, round | B8 빈 검색/중복 제목 축소. 시안 파일 선택 화면은 OS UI 설명용 |
| [74:753](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=74-753) | Result / Complete before finalization | 390×844 · 기본 라이트 | `#/result/{id}` | 잠정/확정/정정/범위 복구 구분, 순포인트·받을/줄 방향·고정 report | match-settlement, ui-audit, result-sharing, audit-followup | B3/B4 정보 위계·결과 공유 추가. 과거 시안 전체 배치는 추가 시각 대조 필요 |
| [74:792](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=74-792) | Result / Provisional | 390×844 · 기본 라이트 | `#/result/{id}` | 잠정/확정/정정/범위 복구 구분, 순포인트·받을/줄 방향·고정 report | match-settlement, ui-audit, result-sharing, audit-followup | B3/B4 정보 위계·결과 공유 추가. 과거 시안 전체 배치는 추가 시각 대조 필요 |
| [74:814](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=74-814) | Result / Final and correction | 390×844 · 기본 라이트 | `#/result/{id}` | 잠정/확정/정정/범위 복구 구분, 순포인트·받을/줄 방향·고정 report | match-settlement, ui-audit, result-sharing, audit-followup | B3/B4 정보 위계·결과 공유 추가. 과거 시안 전체 배치는 추가 시각 대조 필요 |
| [74:836](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=74-836) | Photo / Choose and map | 390×844 · 기본 라이트 | `#/photo/{id}` | 선택·매핑·취소·교정·충돌·원본 복귀·이탈 보존 | photo-audit, photo-preservation, photo-par-and-install, audit-followup | A2/B6 자원 제한·영역 손잡이·문맥 라벨 추가. 충돌 외 셀 적용 정책 유지 |
| [74:858](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=74-858) | Photo / Conflict and selected review | 390×899 · 기본 라이트 | `#/photo/{id}` | 선택·매핑·취소·교정·충돌·원본 복귀·이탈 보존 | photo-audit, photo-preservation, photo-par-and-install, audit-followup | A2/B6 자원 제한·영역 손잡이·문맥 라벨 추가. 충돌 외 셀 적용 정책 유지 |
| [74:888](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=74-888) | Photo / Failure cancellation and stale data | 390×844 · 기본 라이트 | `#/photo/{id}` | 선택·매핑·취소·교정·충돌·원본 복귀·이탈 보존 | photo-audit, photo-preservation, photo-par-and-install, audit-followup | A2/B6 자원 제한·영역 손잡이·문맥 라벨 추가. 충돌 외 셀 적용 정책 유지 |
| [74:905](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=74-905) | Backup / Preserve and restore | 390×844 · 기본 라이트 | `#/backup` | 최신 저장본 내보내기, 미변경 병합 차단, 전체 복원·직전 보관본 원자성 | backup-current, audit-followup, round | 다운로드 요청과 파일 저장 성공 구분. OS 파일 선택과 실제 브라우저 동작은 의도된 차이 |
| [74:926](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=74-926) | History / Search and revisions | 390×844 · 기본 라이트 | `#/history` | 코스·참가자 검색, 날짜/상태/환경, 정정 계보와 최신판 유지 | history-lineage, library-followup | B2 구성 재사용·B7 참가자 검색 추가 |
| [74:958](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=74-958) | Stats / Interpretable aggregate | 390×844 · 기본 라이트 | `#/stats` | 최신 확정본 중심의 모임 전체 통계, 동명이인 자동 합치지 않음 | ui-audit, history-lineage | 개인 성장 통계가 아님을 문구로 구분 |
| [74:983](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=74-983) | Help / Task focused | 390×844 · 기본 라이트 | `#/help` | 설치 안내·버전·기기별 지원 행동 | brand, task-navigation, photo-par-and-install | 실제 OS 설치 대화상자는 별도 검증 A8 |
| [78:776](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=78-776) | Live / Dark / System theme | 390×1074 · 다크 | `#/live/{id}` | 편집 위치 유지, 미입력·파·초안·저장 오류·충돌 구분 | deep-input, input-position, round-write, concurrent-editors, score-course-conflict | B1 CTA/이동 정책 갱신. 시안 고정 인원·높이는 앱 반응형과 의도된 차이 |
| [78:793](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=78-793) | Desktop / Score overview and entry | 1360×1114 · 기본 라이트 | `#/live/{id}` | 편집 위치 유지, 미입력·파·초안·저장 오류·충돌 구분 | deep-input, input-position, round-write, concurrent-editors, score-course-conflict | B1 CTA/이동 정책 갱신. 시안 고정 인원·높이는 앱 반응형과 의도된 차이 |
| [78:833](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=78-833) | Desktop / Photo approval review | 960×844 · 기본 라이트 | `#/photo/{id}` | 선택·매핑·취소·교정·충돌·원본 복귀·이탈 보존 | photo-audit, photo-preservation, photo-par-and-install, audit-followup | A2/B6 자원 제한·영역 손잡이·문맥 라벨 추가. 충돌 외 셀 적용 정책 유지 |
| [78:847](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=78-847) | Desktop / Rule settings | 960×844 · 기본 라이트 | `#/builder` | 간편/고급 전환에도 적용 규칙 보임, 계산 예시 펼치기, 초안 보존 | setup-design, preset-import-race, preset-recovery | B5/B8 요약과 접힘 반영. 최종 게임 1개 제외 버튼 숨김 |
| [84:995](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=84-995) | Prototype / Preset JSON · system file selection | 390×844 · 기본 라이트 | `#/presets` | 기본/저장 룰, 파일 검증·취소, 명시 선택으로 시작 | preset-recovery, preset-import-race, round | B8 빈 검색/중복 제목 축소. 시안 파일 선택 화면은 OS UI 설명용 |
| [84:1007](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=84-1007) | Photo / Scorecard selected · ready to read | 390×844 · 기본 라이트 | `#/photo/{id}` | 선택·매핑·취소·교정·충돌·원본 복귀·이탈 보존 | photo-audit, photo-preservation, photo-par-and-install, audit-followup | A2/B6 자원 제한·영역 손잡이·문맥 라벨 추가. 충돌 외 셀 적용 정책 유지 |
| [84:1029](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=84-1029) | Photo / Applied · scorecard | 390×1125 · 기본 라이트 | `#/live/{id}` | 편집 위치 유지, 미입력·파·초안·저장 오류·충돌 구분 | deep-input, input-position, round-write, concurrent-editors, score-course-conflict | B1 CTA/이동 정책 갱신. 시안 고정 인원·높이는 앱 반응형과 의도된 차이 |
| [84:1233](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=84-1233) | Photo / Confirm leaving review | 390×844 · 기본 라이트 | `#/photo/{id}` | 선택·매핑·취소·교정·충돌·원본 복귀·이탈 보존 | photo-audit, photo-preservation, photo-par-and-install, audit-followup | A2/B6 자원 제한·영역 손잡이·문맥 라벨 추가. 충돌 외 셀 적용 정책 유지 |
| [84:1256](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=84-1256) | Live / Next hole / 8 players / 390 | 390×844 · 기본 라이트 | `#/live/{id}` | 편집 위치 유지, 미입력·파·초안·저장 오류·충돌 구분 | deep-input, input-position, round-write, concurrent-editors, score-course-conflict | B1 CTA/이동 정책 갱신. 시안 고정 인원·높이는 앱 반응형과 의도된 차이 |
| [84:1385](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=84-1385) | Live / Next hole / 4 players / 320 | 320×568 · 기본 라이트 | `#/live/{id}` | 편집 위치 유지, 미입력·파·초안·저장 오류·충돌 구분 | deep-input, input-position, round-write, concurrent-editors, score-course-conflict | B1 CTA/이동 정책 갱신. 시안 고정 인원·높이는 앱 반응형과 의도된 차이 |
| [84:1466](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=84-1466) | Desktop / Photo approval saved | 1360×1114 · 기본 라이트 | `#/live/{id}` | 편집 위치 유지, 미입력·파·초안·저장 오류·충돌 구분 | deep-input, input-position, round-write, concurrent-editors, score-course-conflict | B1 CTA/이동 정책 갱신. 시안 고정 인원·높이는 앱 반응형과 의도된 차이 |
| [86:1315](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=86-1315) | Data protection / Setup · already started | 390×844 · 기본 라이트 | `#/setup` | 코스·선수·룰 요약, 초안 보존, 이미 시작한 기록 중복 생성 방지 | setup-design, ux-release, ux-improvements | B5 3개 섹션·이동 버튼·오류 초점·프리셋 구버전 표시 추가 |
| [86:1332](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=86-1332) | Data protection / Result · arithmetic range recovery | 390×844 · 기본 라이트 | `#/result/{id}` | 잠정/확정/정정/범위 복구 구분, 순포인트·받을/줄 방향·고정 report | match-settlement, ui-audit, result-sharing, audit-followup | B3/B4 정보 위계·결과 공유 추가. 과거 시안 전체 배치는 추가 시각 대조 필요 |
| [86:1350](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=86-1350) | Data protection / Backup · unchanged merge preview | 390×844 · 기본 라이트 | `#/backup` | 최신 저장본 내보내기, 미변경 병합 차단, 전체 복원·직전 보관본 원자성 | backup-current, audit-followup, round | 다운로드 요청과 파일 저장 성공 구분. OS 파일 선택과 실제 브라우저 동작은 의도된 차이 |
| [91:1337](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=91-1337) | Data protection / Screen error · preserve original | 390×844 · 기본 라이트 | `#/오류가 발생한 경로 → backup` | 렌더 실패 시 기존 원본 보존 및 백업 진입 | audit-followup, security-headers | Figma는 오류 예시, 앱은 실제 오류 경계를 통해 진입 |
| [91:1346](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=91-1346) | Data protection / Backup · damaged record replace preview | 390×911 · 기본 라이트 | `#/backup` | 최신 저장본 내보내기, 미변경 병합 차단, 전체 복원·직전 보관본 원자성 | backup-current, audit-followup, round | 다운로드 요청과 파일 저장 성공 구분. OS 파일 선택과 실제 브라우저 동작은 의도된 차이 |
| [91:1390](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=91-1390) | Live / Two-tab conflict · stored score and unsaved draft | 390×875 · 기본 라이트 | `#/live/{id}` | 편집 위치 유지, 미입력·파·초안·저장 오류·충돌 구분 | deep-input, input-position, round-write, concurrent-editors, score-course-conflict | B1 CTA/이동 정책 갱신. 시안 고정 인원·높이는 앱 반응형과 의도된 차이 |
| [95:1385](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=95-1385) | Live / Conflict resolved · 3 gross | 390×844 · 기본 라이트 | `#/live/{id}` | 편집 위치 유지, 미입력·파·초안·저장 오류·충돌 구분 | deep-input, input-position, round-write, concurrent-editors, score-course-conflict | B1 CTA/이동 정책 갱신. 시안 고정 인원·높이는 앱 반응형과 의도된 차이 |
| [95:1423](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=95-1423) | Live / Conflict resolved · 5 gross | 390×844 · 기본 라이트 | `#/live/{id}` | 편집 위치 유지, 미입력·파·초안·저장 오류·충돌 구분 | deep-input, input-position, round-write, concurrent-editors, score-course-conflict | B1 CTA/이동 정책 갱신. 시안 고정 인원·높이는 앱 반응형과 의도된 차이 |
| [95:1461](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=95-1461) | Backup / File selection · no restore pending | 390×844 · 기본 라이트 | `#/backup` | 최신 저장본 내보내기, 미변경 병합 차단, 전체 복원·직전 보관본 원자성 | backup-current, audit-followup, round | 다운로드 요청과 파일 저장 성공 구분. OS 파일 선택과 실제 브라우저 동작은 의도된 차이 |
| [95:1475](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=95-1475) | Backup / Choose a sample JSON | 390×844 · 기본 라이트 | `#/backup` | 최신 저장본 내보내기, 미변경 병합 차단, 전체 복원·직전 보관본 원자성 | backup-current, audit-followup, round | 다운로드 요청과 파일 저장 성공 구분. OS 파일 선택과 실제 브라우저 동작은 의도된 차이 |
| [95:1491](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=95-1491) | Backup / Restored · previous snapshot available | 390×844 · 기본 라이트 | `#/backup` | 최신 저장본 내보내기, 미변경 병합 차단, 전체 복원·직전 보관본 원자성 | backup-current, audit-followup, round | 다운로드 요청과 파일 저장 성공 구분. OS 파일 선택과 실제 브라우저 동작은 의도된 차이 |
| [95:1507](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=95-1507) | Result / Recovery copy · original retained | 390×844 · 기본 라이트 | `#/result/{id}` | 잠정/확정/정정/범위 복구 구분, 순포인트·받을/줄 방향·고정 report | match-settlement, ui-audit, result-sharing, audit-followup | B3/B4 정보 위계·결과 공유 추가. 과거 시안 전체 배치는 추가 시각 대조 필요 |
| [95:1519](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=95-1519) | Photo / Source A · selected score cell | 390×844 · 기본 라이트 | `#/photo/{id}` | 선택·매핑·취소·교정·충돌·원본 복귀·이탈 보존 | photo-audit, photo-preservation, photo-par-and-install, audit-followup | A2/B6 자원 제한·영역 손잡이·문맥 라벨 추가. 충돌 외 셀 적용 정책 유지 |
| [95:1535](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=95-1535) | Photo / Source B · selected score cell | 390×844 · 기본 라이트 | `#/photo/{id}` | 선택·매핑·취소·교정·충돌·원본 복귀·이탈 보존 | photo-audit, photo-preservation, photo-par-and-install, audit-followup | A2/B6 자원 제한·영역 손잡이·문맥 라벨 추가. 충돌 외 셀 적용 정책 유지 |
| [95:1619](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=95-1619) | Backup / Download requested · device confirmation | 390×844 · 기본 라이트 | `#/backup` | 최신 저장본 내보내기, 미변경 병합 차단, 전체 복원·직전 보관본 원자성 | backup-current, audit-followup, round | 다운로드 요청과 파일 저장 성공 구분. OS 파일 선택과 실제 브라우저 동작은 의도된 차이 |
| [95:1631](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=95-1631) | Help / Android install | 390×844 · 기본 라이트 | `#/help` | 설치 안내·버전·기기별 지원 행동 | brand, task-navigation, photo-par-and-install | 실제 OS 설치 대화상자는 별도 검증 A8 |
| [95:1557](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=95-1557) | Home / Round dashboard · recovery retry | 390×844 · 기본 라이트 | `#/home` | 진행 재개·설정 초안·기록 오류 재시도·새 라운드 우선순위 | brand, task-navigation, ux-improvements | B8 빈 최근 기록의 반복 제목 축소 |
| [96:1533](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=96-1533) | Live / New round · no entered holes | 390×1074 · 기본 라이트 | `#/live/{id}` | 편집 위치 유지, 미입력·파·초안·저장 오류·충돌 구분 | deep-input, input-position, round-write, concurrent-editors, score-course-conflict | B1 CTA/이동 정책 갱신. 시안 고정 인원·높이는 앱 반응형과 의도된 차이 |
| [96:1550](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=96-1550) | Live / First missing hole · resumed | 390×1074 · 기본 라이트 | `#/live/{id}` | 편집 위치 유지, 미입력·파·초안·저장 오류·충돌 구분 | deep-input, input-position, round-write, concurrent-editors, score-course-conflict | B1 CTA/이동 정책 갱신. 시안 고정 인원·높이는 앱 반응형과 의도된 차이 |
| [96:1567](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=96-1567) | Live / Correction copy · original finalized | 390×1074 · 기본 라이트 | `#/live/{id}` | 편집 위치 유지, 미입력·파·초안·저장 오류·충돌 구분 | deep-input, input-position, round-write, concurrent-editors, score-course-conflict | B1 CTA/이동 정책 갱신. 시안 고정 인원·높이는 앱 반응형과 의도된 차이 |

## 남은 실제 검증

- 새 통합 후보에서 전체 자동 회귀와 대표 실제 화면을 실행해 구현 결과를 확인한다. 개별 모듈 시험과 수집만으로 완료 처리하지 않는다.
- 50개 상태의 모든 실화면·확대·초점 복귀·동적 오류 조합을 독립 대조한 결과는 아직 아니다.
- 실제 사용자에게 저장/이동, 받을/줄 방향, 잠정/확정 구분을 설명하게 하는 이해도 시험은 미수행이다.
- 실기기 터치·가상 키보드·VoiceOver/TalkBack·야외 가독성·설치 후 종료/복원은 A8에서 마지막에 검증한다.


# Notch 디자인·접근성 대응표 · 2026-12-10

## 범위와 판정

기존 UX 페이지 `72:223`의 **50개 화면**을 모두 목록화하고 실제 Figma PNG를 열어 문구·레이아웃을 검토했다. **105개 프로토타입 연결**(화면 이동 102, 뒤로 3)을 조사했다. 모든 NAVIGATE_TO 대상은 해당 50개 화면 안에 존재한다. 구조·연결의 유효성 확인은 전체 프로토타입을 사용자처럼 재생하거나 모든 상태의 실제 앱을 시각적으로 대조한 결과와 다르다.

기존 Figma 본문 1,164개에 대해 불투명 단색 조상 배경과 글자색의 대비를 계산했다. 측정 대상에서 기준 미달 0개, 최소 4.86:1이며 반투명/지원 외 조건 2개는 계산에서 제외했다. 겹친 형제 레이어·사진 배경·초점·스크린리더를 이 계산으로 검증했다고 보지 않는다. 기존 UI 자체를 전부 접근성 인증한 결과가 아니다.

[구조·연결·대비 및 변경 노드 JSON](evidence/design-matrix-20261210.json)에 범위와 제외 조건을 남겼다. 이 수치는 대표 노드 문구 수정 **이전** 색상 조사이며 이번 수정에서 색상은 바꾸지 않았다.

## 이번 구현

- 설정을 같은 페이지의 코스 / 선수 / 룰 3개 섹션으로 나누고, 상단 실시간 요약과 키보드로 이동하는 버튼을 추가했다. 시작 버튼 가까이에도 코스·인원·홀·게임·총타/네트 기준을 확인할 수 있다.
- 설정 오류 후 첫 잘못된 필드로 초점을 이동한다. 접힌 홀 설정 안의 오류는 섹션을 열고 이동한다. Field는 기존 id와 설명 연결을 유지하고 오류와 힌트를 함께 읽을 수 있다.
- 배판·후핸디·보너스·0을 포함한 한도·환산·스킨스 동점의 실제 적용 내용을 간편 화면에서도 표시한다. 계산 예시는 기본 접힘으로 바꾸며, 마지막 게임 하나의 의미 없는 제외 버튼은 숨긴다.
- 과거 프리셋 v1을 재사용한 설정에서 최신 v2가 적용된 것처럼 보이지 않는다. 현재 버전은 별도 보존 옵션으로 표시하고, 최신 룰로 바꾸는 것은 명시적으로 선택한 경우에만 한다.
- 홈의 빈 최근 기록은 제목과 빈 영역 대신 짧은 한 문장으로 표시한다. 기존 데이터/룰을 삭제하지 않는다.
- 화면 폭 640/320px는 1280px 화면의 200%/400% 확대 시 **레이아웃 너비와 같은 조건**으로 회귀를 작성했다. 실제 브라우저 메뉴 확대·가상 키보드·VoiceOver/TalkBack의 검증 완료와 동일시하지 않는다.

별도로 [실제 Chrome 키보드·확대 검증](keyboard-zoom-20261210.md)에서 설정→2인 입력→잠정 결과→백업 내려받기의 키보드 조작, Chrome 표시 기준 200%/400% 결과·백업 조작, OS 합성 사진 선택과 영역 왼쪽 위 0→1% 조정을 확인했다. 중간 활성 탭 복귀와 종료 확인에는 포인터가 사용되었으며, 모든 화면·배율의 무포인터 전체 여정이나 모바일 스크린리더 검증으로 확대하지 않는다. 로컬 검증 빌드의 식별값과 통합 커밋 대응은 해당 기록을 따른다.

앱 색상은 기존 토큰을 재사용했다. 소스의 단색 조합 대비는 밝은 테마 본문 15.54, 보조 6.91, 보조/틴트 5.58, 주 버튼 6.02, 오류 6.81:1이며, 어두운 테마는 각각 14.30 / 8.49 / 6.41 / 8.49 / 7.85:1이다. 이는 지정한 10개 토큰 조합이며 모든 합성/상태의 자동 검사는 아니다.

## 대표 Figma 갱신

설정 `74:605`에 코스·선수·룰 번호/의미, 간편 룰 `74:645`에 적용 중인 규칙과 기본 접힘 예시, 입력 `74:231`에 미입력 3명 파 채움의 명시 문구, 결과 `74:753`에 양수 부호·순포인트·받을 방향과 피연산자 의미를 반영했다. 기존 컴포넌트 인스턴스·글꼴·색상과 105개 연결은 보존했고 확정 페이지나 기존 상태를 삭제하지 않았다.

첫 네 화면을 렌더해 해당 문구와 줄바꿈을 직접 확인했고, 이후 남은 46개도 모두 렌더 검토했다. 원래 한국어는 Noto Sans KR, 기존 ± 글리프는 Inter이다. 편집 가능한 텍스트·기존 인스턴스를 유지했다. 전체 50개가 후보 앱과 픽셀 단위로 동기화됐다는 뜻은 아니다. Figma 입력 카드 높이와 설명용 카드·OS 화면 mock은 실제 앱의 반응형 폼·표·대화상자와 구분했다. 아래 전체 시안 렌더 검토에 수정과 의도 차이를 기록했다.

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
| [86:1332](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=86-1332) | Data protection / Result · arithmetic range recovery | 390×844 · 기본 라이트 | `#/result/{id}` · `#/live/{id}` | 잠정/확정/정정/범위 복구 구분, 순포인트·받을/줄 방향·고정 report | round-write, match-settlement, ui-audit, result-sharing, audit-followup | 결과 시안에 대응하는 복구 기능을 live 경로에서 캡처. 두 경로 전체 배치 동일성은 미검증 |
| [86:1350](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=86-1350) | Data protection / Backup · unchanged merge preview | 390×844 · 기본 라이트 | `#/backup` | 최신 저장본 내보내기, 미변경 병합 차단, 전체 복원·직전 보관본 원자성 | backup-current, audit-followup, round | 다운로드 요청과 파일 저장 성공 구분. OS 파일 선택과 실제 브라우저 동작은 의도된 차이 |
| [91:1337](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=91-1337) | Data protection / Screen error · preserve original | 390×844 · 기본 라이트 | `#/오류가 발생한 경로 → backup` | 렌더 실패 시 기존 원본 보존 및 백업 진입 | audit-followup, security-headers | Figma는 오류 예시, 앱은 실제 오류 경계를 통해 진입 |
| [91:1346](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=91-1346) | Data protection / Backup · damaged record replace preview | 390×911 · 기본 라이트 | `#/backup` | 최신 저장본 내보내기, 미변경 병합 차단, 전체 복원·직전 보관본 원자성 | backup-current, audit-followup, round | 다운로드 요청과 파일 저장 성공 구분. OS 파일 선택과 실제 브라우저 동작은 의도된 차이 |
| [91:1390](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=91-1390) | Live / Two-tab conflict · stored score and unsaved draft | 390×875 · 기본 라이트 | `#/live/{id}` | 편집 위치 유지, 미입력·파·초안·저장 오류·충돌 구분 | deep-input, input-position, round-write, concurrent-editors, score-course-conflict | B1 CTA/이동 정책 갱신. 시안 고정 인원·높이는 앱 반응형과 의도된 차이 |
| [95:1385](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=95-1385) | Live / Conflict resolved · 3 gross | 390×844 · 기본 라이트 | `#/live/{id}` | 편집 위치 유지, 미입력·파·초안·저장 오류·충돌 구분 | deep-input, input-position, round-write, concurrent-editors, score-course-conflict | B1 CTA/이동 정책 갱신. 시안 고정 인원·높이는 앱 반응형과 의도된 차이 |
| [95:1423](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=95-1423) | Live / Conflict resolved · 5 gross | 390×844 · 기본 라이트 | `#/live/{id}` | 편집 위치 유지, 미입력·파·초안·저장 오류·충돌 구분 | deep-input, input-position, round-write, concurrent-editors, score-course-conflict | B1 CTA/이동 정책 갱신. 시안 고정 인원·높이는 앱 반응형과 의도된 차이 |
| [95:1461](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=95-1461) | Backup / File selection · no restore pending | 390×844 · 기본 라이트 | `#/backup` | 최신 저장본 내보내기, 미변경 병합 차단, 전체 복원·직전 보관본 원자성 | backup-current, audit-followup, round | 다운로드 요청과 파일 저장 성공 구분. OS 파일 선택과 실제 브라우저 동작은 의도된 차이 |
| [95:1475](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=95-1475) | Backup / Choose a sample JSON | 390×844 · 기본 라이트 | `#/backup` | 최신 저장본 내보내기, 미변경 병합 차단, 전체 복원·직전 보관본 원자성 | backup-current, audit-followup, round | 다운로드 요청과 파일 저장 성공 구분. OS 파일 선택과 실제 브라우저 동작은 의도된 차이 |
| [95:1491](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=95-1491) | Backup / Restored · previous snapshot available | 390×844 · 기본 라이트 | `#/backup` | 최신 저장본 내보내기, 미변경 병합 차단, 전체 복원·직전 보관본 원자성 | backup-current, audit-followup, round | 다운로드 요청과 파일 저장 성공 구분. OS 파일 선택과 실제 브라우저 동작은 의도된 차이 |
| [95:1507](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=95-1507) | Result / Recovery copy · original retained | 390×844 · 기본 라이트 | `#/result/{id}` · `#/live/{id}` | 잠정/확정/정정/범위 복구 구분, 순포인트·받을/줄 방향·고정 report | round-write, match-settlement, ui-audit, result-sharing, audit-followup | 결과 시안에 대응하는 복구 기능을 live 경로에서 캡처. 두 경로 전체 배치 동일성은 미검증 |
| [95:1519](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=95-1519) | Photo / Source A · selected score cell | 390×844 · 기본 라이트 | `#/photo/{id}` | 선택·매핑·취소·교정·충돌·원본 복귀·이탈 보존 | photo-audit, photo-preservation, photo-par-and-install, audit-followup | A2/B6 자원 제한·영역 손잡이·문맥 라벨 추가. 충돌 외 셀 적용 정책 유지 |
| [95:1535](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=95-1535) | Photo / Source B · selected score cell | 390×844 · 기본 라이트 | `#/photo/{id}` | 선택·매핑·취소·교정·충돌·원본 복귀·이탈 보존 | photo-audit, photo-preservation, photo-par-and-install, audit-followup | A2/B6 자원 제한·영역 손잡이·문맥 라벨 추가. 충돌 외 셀 적용 정책 유지 |
| [95:1619](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=95-1619) | Backup / Download requested · device confirmation | 390×844 · 기본 라이트 | `#/backup` | 최신 저장본 내보내기, 미변경 병합 차단, 전체 복원·직전 보관본 원자성 | backup-current, audit-followup, round | 다운로드 요청과 파일 저장 성공 구분. OS 파일 선택과 실제 브라우저 동작은 의도된 차이 |
| [95:1631](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=95-1631) | Help / Android install | 390×844 · 기본 라이트 | `#/help` | 설치 안내·버전·기기별 지원 행동 | brand, task-navigation, photo-par-and-install | 실제 OS 설치 대화상자는 별도 검증 A8 |
| [95:1557](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=95-1557) | Home / Round dashboard · recovery retry | 390×844 · 기본 라이트 | `#/home` | 진행 재개·설정 초안·기록 오류 재시도·새 라운드 우선순위 | brand, task-navigation, ux-improvements | B8 빈 최근 기록의 반복 제목 축소 |
| [96:1533](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=96-1533) | Live / New round · no entered holes | 390×1074 · 기본 라이트 | `#/live/{id}` | 편집 위치 유지, 미입력·파·초안·저장 오류·충돌 구분 | deep-input, input-position, round-write, concurrent-editors, score-course-conflict | B1 CTA/이동 정책 갱신. 시안 고정 인원·높이는 앱 반응형과 의도된 차이 |
| [96:1550](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=96-1550) | Live / First missing hole · resumed | 390×1074 · 기본 라이트 | `#/live/{id}` | 편집 위치 유지, 미입력·파·초안·저장 오류·충돌 구분 | deep-input, input-position, round-write, concurrent-editors, score-course-conflict | B1 CTA/이동 정책 갱신. 시안 고정 인원·높이는 앱 반응형과 의도된 차이 |
| [96:1567](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=96-1567) | Live / Correction copy · original finalized | 390×1074 · 기본 라이트 | `#/live/{id}` | 편집 위치 유지, 미입력·파·초안·저장 오류·충돌 구분 | deep-input, input-position, round-write, concurrent-editors, score-course-conflict | B1 CTA/이동 정책 갱신. 시안 고정 인원·높이는 앱 반응형과 의도된 차이 |

## 후보 0.3.0 신규 대표 상태와 보존 증거

UX 페이지 이름을 **노치 · UX 0.3.0 (후보)**로 표시했다. 검토 시점 운영 버전 0.2.8과 구분하며, 배포 완료를 뜻하지 않는다. 기존 50개 상태·105개 연결을 보존하고 신규 대표 상태 3개만 추가했다. 신규 3개에는 프로토타입 연결을 추가하지 않았다.

| 신규 노드 | 앱 경로 | 대표 상태·차이 | 렌더 증거 |
|---|---|---|---|
| [131:1701](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=131-1701) | `#/history` | 구성 재사용 · 실제 앱은 개별 체크박스가 있는 모달, 시안은 모두 선택한 요약 | [PNG](evidence/design-20261210/figma-reuse.png) |
| [131:1722](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=131-1722) | `#/result/{id}` | 결과 공유 · 실제 텍스트/PNG 전체 보고서, 시안은 편집 가능한 대표 내용 | [PNG](evidence/design-20261210/figma-share.png) |
| [131:1745](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=131-1745) | `#/photo/{id}` | 영역 편집 · 실제 손잡이는 이미지 위, 시안은 키보드 이름을 펼쳐 표시한 설명 배치 | [PNG](evidence/design-20261210/figma-crop.png) |

기존 대표 수정 증거: [설정](evidence/design-20261210/figma-setup.png) · [간편 룰](evidence/design-20261210/figma-builder.png) · [입력](evidence/design-20261210/figma-live.png) · [결과](evidence/design-20261210/figma-result.png). 신규 상태의 모든 본문은 Noto Sans KR이며 이미지로 평탄화한 UI는 없다. 직접 렌더해 잘린 글자/겹침/줄바꿈과 기본 1 P 단위의 예시 +6/+2/−2/−6 P를 확인했다. 7개 PNG는 Figma 렌더 증거이며 브라우저 캡처와 구분한다.

## 전체 시안 렌더 검토

기존 **50/50개** 화면의 정지 렌더와 신규 **3/3개** 대표 상태를 직접 열어 검토했다. 각 노드의 렌더 SHA-256·판정·의도 차이는 [JSON의 figmaVisualReview.screens](evidence/design-matrix-20261210.json)에 50행으로 남겼다. Figma 320/390px의 내부 스크롤 아래 내용은 정지 렌더에 포함되지 않으므로 전체 스크롤/프로토타입 재생 완료로 세지 않는다.

추가로 **18개 기존 상태의 40개 노드**를 수정하고 모두 다시 렌더해 확인했다. 첫 대표 수정 4개를 합치면 22개 기존 상태가 갱신되었고, 신규 상태 3개는 별도로 유지한다.

| 범위 | 발견과 처리 | 증거 |
|---|---|---|
| 입력 11개 | 10개 미입력 상태의 인원 수와 `파로 채우고 다음 홀`을 명시. 모든 타수가 있는 정정 사본은 저장 안내로 구분 | [320px](evidence/design-20261210/figma-live-320-after.png), [다크](evidence/design-20261210/figma-live-dark-after.png) |
| 잠정·확정 결과와 데스크톱 룰 예시 3개 | 모호한 화살표를 받을 방향으로 바꾸고 타차·기준 포인트·배수·양수 부호를 표시 | [잠정 결과](evidence/design-20261210/figma-result-provisional-after.png) |
| 데스크톱 입력·사진 적용 2개 | 9홀 개요와 현재 홀 수치를 일치시킴. 사진 적용 알림이 세 번째 열이 되어 개요를 좁히던 배치를 개요 안으로 이동 | [적용 전](evidence/design-20261210/figma-desktop-photo-before.png), [적용 후](evidence/design-20261210/figma-desktop-photo-after.png), [입력](evidence/design-20261210/figma-desktop-live-after.png) |
| 도움말 iOS·Android 2개 | 오래된 0.2.2 표시를 `0.3.0 후보`로 바꾸어 운영 버전과 구분 | [도움말](evidence/design-20261210/figma-help-version-after.png) |
| 나머지 설명 상태 | 고급 조건 요약, 복원 경고, 충돌 해결, 원본 A/B, 설치 안내의 계층·줄바꿈 확인. OS 파일 선택 mock·축약 복구 화면·복합 실패 설명은 실제 앱과의 의도 차이로 기록 | 노드별 JSON 판정 |

최종 페이지는 `노치 · UX 0.3.0 (후보)`이며 **기존 50 + 신규 3 = 53개**다. **102개 화면 이동 + 3개 뒤로 = 105개 연결**이 남아 있고 끊어진 화면 이동 대상은 없다. 확정된 기존 페이지나 화면은 삭제하지 않았다. 모든 시안의 픽셀을 앱으로 복제한 결과가 아니라 의미·배치 결함을 고치고 구현상의 차이를 명시한 검토다.

## 실제 회귀 추적

아래는 50개 상태를 **검사 제목과 실제 단언 범위**에 대응한 표다. 동일 경로의 검사 통과를 시안 전체 재생으로 세지 않는다. [최종 후보 실행](https://github.com/andrew427dev/Notch/actions/runs/48579111480) `04f8db1`은 API에서 **completed/success**를 확인했고, browser-tests.json에서 40개 검사 제목·파일과 양 엔진 결과 **80건 모두 통과**를 정확히 대응했다. 전체 브라우저 회귀는 **242 통과 / 실패 0 / 건너뜀 0 / 불안정 0**, 구버전 복원은 **2/2 통과**다. 화면의 독립 시각 검토 원본은 여전히 `cb70f69` 실행의 50개 PNG이며 당시 **241/242**와 E17 Chromium 시간 초과 이력을 보존한다. 앱 배포 자산 동일성은 아래 최종 후보 절에 별도 기록했고, 후보 통과를 운영 배포 완료로 표시하지 않는다.

| 노드 | 검사 | 실제 단언 범위 | 남는 차이 |
|---|---|---|---|
| 74:231 | E01 | 4명 저장 후 같은 홀 유지 | Figma 390px 저장 화면의 모든 문구/배치 직접 대조는 별도 |
| 74:297 | E02 | 편집 중 상태와 인라인 오류 배치 | 시안 고정 인원/높이와 전체 동일성 미확인 |
| 74:363 | E03 | 저장 실패 초안 보존 및 명시 재시도 | 오류별 시각 상태 전체 대조 미완료 |
| 74:429 | E04 | 8명·긴 이름·미입력 및 다음 홀 | 시험 너비 320px, 시안 390px와 다름 |
| 74:539 | E05 | 320px 미입력과 저장값 구분 | 시안은 4명, 시험 인원은 별도 조건 |
| 74:605 | E06 | 설정 요약·키보드 이동·오류 초점 | 전체 시안 픽셀 동등성 미확인 |
| 74:645 | E07 | 간편 요약·0한도·예시 접힘·제외 버튼 | 시안 대표 문구만 갱신 |
| 74:683 | E08 | 게임별 관련 고급 설정 노출 | 전체 배치/모든 룰 조합 미확인 |
| 74:711 | E09, E12 | 빈 검색 생략 및 프리셋 저장/사용 | 상태별 라이브러리 전체 시각 대조 미완료 |
| 74:753 | E10 | 완료 결과 확정 CTA와 피연산자 | 대표 4선수 표 배치 전체 대조 별도 |
| 74:792 | E11 | 부분 입력 순포인트·받을/줄 장부 | 시안 예시 수치와 시험 데이터 다름 |
| 74:814 | E12, E19 | 확정 report 보존·정정 사본 | 정정 후 모든 시각 상태 대조 별도 |
| 74:836 | E13 | 사진 양식·선수 연결·설정 보존 | 개인 카드 시험으로 일반 표 전체를 보장하지 않음 |
| 74:858 | E14 | 충돌 출처 제거·승인 초기화·원본 초점 | 모든 충돌/필터 조합 미확인 |
| 74:888 | E15, E16 | 준비 취소·외부 변경 보존 | 모든 OCR 실패 시각 상태 미확인 |
| 74:905 | E17 | 다른 창 최신 저장본 내보내기/복원 | 기기 파일 저장 완료는 자동 시험 범위 밖 |
| 74:926 | E18, E19 | 검색·환경·정정 계보·초점 복귀 | 시안 데이터/레이아웃과 전체 동일성 미확인 |
| 74:958 | E19 | 전체 참가자 합산 통계 설명 | 모든 통계 빈 상태/데이터 조합 미확인 |
| 74:983 | E20 | 설치 안내의 플랫폼 선택/전환 | 실제 OS 설치 대화상자 미검증 |
| 78:776 | E21 | 테마·스크린 상대 입력·저장 | 시안 390px 다크 4명 전체 시각 대조 별도 |
| 78:793 | E22 | 1360px 전체 스코어카드와 편집 이동 | 2명 시험이며 시안 4명/높이와 다름 |
| 78:833 | E24, E25 | 사진 후보 검토와 승인/원본 복귀 | 960px 데스크톱 승인 배치 전용 재생 없음 |
| 78:847 | E22 | 1360px 룰 설정·배판 추가·저장 | 시안 960px과 너비 다름 |
| 84:995 | E23 | 파일 선택 취소·중복 선택·초안 보존 | Figma OS 파일 선택 mock은 실제 OS 시각 검증 아님 |
| 84:1007 | E13, E24 | 사진 선택·매핑 후 판독/검토 | 모든 카드 양식의 판독 전 배치 미확인 |
| 84:1029 | E24 | 확인한 후보만 원자적으로 스코어카드 반영 | 합성 카드이며 실제 촬영 품질 미검증 |
| 84:1233 | E25 | 검토값 보존·원본 복귀·이탈 경고 | 실기기 제스처 뒤로가기 별도 |
| 84:1256 | E04 | 8명 상태에서 다음 홀 명시 이동 | 320px 시험, 시안 390px 차이 |
| 84:1385 | E04 | 320px 다음 홀 명시 이동 | 8명 시험, 시안 4명 차이 |
| 84:1466 | E24 | 승인한 OCR 후보 스코어카드 반영 | 1360px 저장 후 화면의 전용 캡처 없음 |
| 86:1315 | E26 | 소비한 설정 재개 시 중복 생성 방지 | 기존 시작 기록의 합성 데이터이며 모든 초안 재진입 조합은 아님 |
| 86:1332 | E27 | 환산 범위 경고·원본 포함 백업·복구 사본 | 시안은 result 경로, 캡처는 live 경로의 동일 보호 기능. 두 경로 배치 동일성은 미검증 |
| 86:1350 | E28 | 미변경 병합 비활성·기존 보관본 보존 | fullPage 이미지의 고정 하단 메뉴 중첩은 별도 스크롤 접근성 검증으로 세지 않음 |
| 91:1337 | E29 | 렌더 오류 복구 경로와 원본 데이터 보존 | 렌더 오류 주입이며 모든 오류 유형을 보장하지 않음 |
| 91:1346 | E29 | 렌더 실패 후 손상 기록의 교체 영향 펼침·원본 보관 | 합성 손상 기록. fullPage 이미지의 고정 메뉴 중첩으로 조작 가능 여부를 확정하지 않음 |
| 91:1390 | E31 | 다른 탭 저장값과 충돌 초안 구분 | 표시 수치/배치는 시험 데이터와 다름 |
| 95:1385 | E31 | 충돌 초안 버리기 후 저장값 복구 | 3타 예시 수치 동등성 미확인 |
| 95:1423 | E31 | 충돌 초안의 명시적 재시도 | 5타 예시 수치 동등성 미확인 |
| 95:1461 | E32 | 취소 후 늦은 파일 미리보기 재등장 차단 | OS 파일 대화상자 표시 자체 미검증 |
| 95:1475 | E17 | JSON 파일 입력과 복원 | Figma 샘플 선택 mock이며 실제 OS UI 미검증 |
| 95:1491 | E28 | 교체 전 보관본 생성·리로드 후 복구 | 완료 문구가 fullPage 캡처에서 고정 하단 메뉴와 겹침. 복원 동작은 E28 단언 통과이며 모든 뷰포트 가림 검증은 아님 |
| 95:1507 | E27 | 원본 보존 및 연결된 복구 사본 생성 | 시안의 결과 경로와 다른 live 복구 사본. 원본과 사본 연결은 E27 데이터 단언으로 확인 |
| 95:1519 | E14, E25 | 선택 셀에서 원본 확대/초점 및 복귀 | A/B별 정확한 시안 셀/사진 대응 미확인 |
| 95:1535 | E14, E25 | 다른 출처 원본 대조와 승인 무효화 | A/B별 정확한 시안 셀/사진 대응 미확인 |
| 95:1619 | E17, E29 | E29 다운로드 내용 검사·요청 상태 캡처, E17 다른 창 최신 기록 백업·복원 | 최종 04f8db1 E17/E29 양 엔진 통과. PNG는 cb70의 E29이며 당시 E17 Chromium 시간 초과 이력 유지. 실제 기기 파일 앱 저장은 범위 밖 |
| 95:1631 | E20 | Android 안내 전환 | 실제 Android 설치/독립 실행 미검증 |
| 95:1557 | E33, E34 | 저장소 재시도·실제 진행률 홈 재개 | OS 종료 후 복원 별도 |
| 96:1533 | E01, E34 | 새 라운드 미입력 첫 홀과 저장 진행률 | 모든 4명 미입력 배치 전체 대조 미완료 |
| 96:1550 | E35 | 복구한 홀 위치 유지·새로고침·다른 탭 | 홈 최초 미입력 탐색의 모든 조합 별도 |
| 96:1567 | E12, E19 | 확정 원본 보존하며 정정 사본 편집 | 실제 정정 계보 전체 시각 대조 별도 |

### 검사 제목과 결과

| 검사 | 파일·정확한 제목 | 후보 실행 결과 |
|---|---|---|
| E01 | [input-position](../../e2e/input-position.spec.ts) · new four-player input stays on the same hole for the final player’s consecutive plus clicks | [Chromium 통과, WebKit 통과](https://github.com/andrew427dev/Notch/actions/runs/48579111480/job/149268064863) |
| E02 | [ux-improvements](../../e2e/ux-improvements.spec.ts) · editing status follows draft and inline error cannot overlap the next player | [Chromium 통과, WebKit 통과](https://github.com/andrew427dev/Notch/actions/runs/48579111480/job/149268064863) |
| E03 | [deep-input](../../e2e/deep-input.spec.ts) · failed score save preserves the draft and blocks default confirmation until retry succeeds | [Chromium 통과, WebKit 통과](https://github.com/andrew427dev/Notch/actions/runs/48579111480/job/149268064863) |
| E04 | [screens](../../e2e/screens.spec.ts) · eight players and long names remain usable on a 320px phone | [Chromium 통과, WebKit 통과](https://github.com/andrew427dev/Notch/actions/runs/48579111480/job/149268064863) |
| E05 | [round](../../e2e/round.spec.ts) · 320 pixel viewport and unloaded score are distinct | [Chromium 통과, WebKit 통과](https://github.com/andrew427dev/Notch/actions/runs/48579111480/job/149268064863) |
| E06 | [setup-design](../../e2e/setup-design.spec.ts) · setup summaries update and keyboard actions reach field errors and section headings | [Chromium 통과, WebKit 통과](https://github.com/andrew427dev/Notch/actions/runs/48579111480/job/149268064863) |
| E07 | [setup-design](../../e2e/setup-design.spec.ts) · simple rules retain effective advanced summary and hide unusable game removal | [Chromium 통과, WebKit 통과](https://github.com/andrew427dev/Notch/actions/runs/48579111480/job/149268064863) |
| E08 | [ui-audit](../../e2e/ui-audit.spec.ts) · the builder exposes only the scoring settings each game uses | [Chromium 통과, WebKit 통과](https://github.com/andrew427dev/Notch/actions/runs/48579111480/job/149268064863) |
| E09 | [library-followup](../../e2e/library-followup.spec.ts) · empty presets keep creation and basic games visible without an empty search | [Chromium 통과, WebKit 통과](https://github.com/andrew427dev/Notch/actions/runs/48579111480/job/149268064863) |
| E10 | [ux-improvements](../../e2e/ux-improvements.spec.ts) · completed result promotes finalization and names audit score operands | [Chromium 통과, WebKit 통과](https://github.com/andrew427dev/Notch/actions/runs/48579111480/job/149268064863) |
| E11 | [result-sharing](../../e2e/result-sharing.spec.ts) · selected player ledger states receiving and paying with labeled operands | [Chromium 통과, WebKit 통과](https://github.com/andrew427dev/Notch/actions/runs/48579111480/job/149268064863) |
| E12 | [round](../../e2e/round.spec.ts) · preset reuse, snapshot, offline reload, frozen report and backup restore | [Chromium 통과, WebKit 통과](https://github.com/andrew427dev/Notch/actions/runs/48579111480/job/149268064863) |
| E13 | [photo-preservation](../../e2e/photo-preservation.spec.ts) · dark personal-card mapping keeps the selected player and preserves separate grid settings | [Chromium 통과, WebKit 통과](https://github.com/andrew427dev/Notch/actions/runs/48579111480/job/149268064863) |
| E14 | [photo-audit](../../e2e/photo-audit.spec.ts) · removing a conflicting source clears approvals and mobile original view receives focus | [Chromium 통과, WebKit 통과](https://github.com/andrew427dev/Notch/actions/runs/48579111480/job/149268064863) |
| E15 | [photo-followup](../../e2e/photo-followup.spec.ts) · preparation can be cancelled while an image read hangs, preserving existing photos | [Chromium 통과, WebKit 통과](https://github.com/andrew427dev/Notch/actions/runs/48579111480/job/149268064863) |
| E16 | [photo-preservation](../../e2e/photo-preservation.spec.ts) · photo edits survive a same-revision replacement, finalization and removal in another tab | [Chromium 통과, WebKit 통과](https://github.com/andrew427dev/Notch/actions/runs/48579111480/job/149268064863) |
| E17 | [backup-current](../../e2e/backup-current.spec.ts) · backup reads records saved by another visible window and restores them independently | [Chromium 통과, WebKit 통과](https://github.com/andrew427dev/Notch/actions/runs/48579111480/job/149268064863) |
| E18 | [library-followup](../../e2e/library-followup.spec.ts) · participant and environment filters preserve correction families and a latest-version link | [Chromium 통과, WebKit 통과](https://github.com/andrew427dev/Notch/actions/runs/48579111480/job/149268064863) |
| E19 | [ux-release](../../e2e/ux-release.spec.ts) · history keeps search, return focus and correction families, and all-participant statistics explain scope | [Chromium 통과, WebKit 통과](https://github.com/andrew427dev/Notch/actions/runs/48579111480/job/149268064863) |
| E20 | [photo-par-and-install](../../e2e/photo-par-and-install.spec.ts) · installation guide selects the mobile platform, supports switching and explains offline availability | [Chromium 통과, WebKit 통과](https://github.com/andrew427dev/Notch/actions/runs/48579111480/job/149268064863) |
| E21 | [round](../../e2e/round.spec.ts) · screen relative input, assist metadata, theme and local persistence | [Chromium 통과, WebKit 통과](https://github.com/andrew427dev/Notch/actions/runs/48579111480/job/149268064863) |
| E22 | [screens](../../e2e/screens.spec.ts) · nine task screens share navigation and use their task layouts at 1360 | [Chromium 통과, WebKit 통과](https://github.com/andrew427dev/Notch/actions/runs/48579111480/job/149268064863) |
| E23 | [preset-import-race](../../e2e/preset-import-race.spec.ts) · cancelling file selection and declining replacement preserve the draft; the same file can be selected again | [Chromium 통과, WebKit 통과](https://github.com/andrew427dev/Notch/actions/runs/48579111480/job/149268064863) |
| E24 | [round](../../e2e/round.spec.ts) · multiple local OCR images require review before atomic score import | [Chromium 통과, WebKit 통과](https://github.com/andrew427dev/Notch/actions/runs/48579111480/job/149268064863) |
| E25 | [ux-release](../../e2e/ux-release.spec.ts) · 144 OCR cells use bounded hole groups, retain selections and return from original before guarded exit | [Chromium 통과, WebKit 통과](https://github.com/andrew427dev/Notch/actions/runs/48579111480/job/149268064863) |
| E26 | [round-write](../../e2e/round-write.spec.ts) · reopening a consumed setup preserves one round and its saved score | [Chromium 통과, WebKit 통과](https://github.com/andrew427dev/Notch/actions/runs/48579111480/job/149268064863) |
| E27 | [round-write](../../e2e/round-write.spec.ts) · archive backup opens its original range-limited scorecard and creates an explicit linked copy | [Chromium 통과, WebKit 통과](https://github.com/andrew427dev/Notch/actions/runs/48579111480/job/149268064863) |
| E28 | [ux-release](../../e2e/ux-release.spec.ts) · replace preview creates an atomic recovery copy and can restore it after a reload | [Chromium 통과, WebKit 통과](https://github.com/andrew427dev/Notch/actions/runs/48579111480/job/149268064863) |
| E29 | [audit-followup](../../e2e/audit-followup.spec.ts) · render failures expose a recovery path without deleting stored scores | [Chromium 통과, WebKit 통과](https://github.com/andrew427dev/Notch/actions/runs/48579111480/job/149268064863) |
| E30 | [preset-recovery](../../e2e/preset-recovery.spec.ts) · legacy missing preset preview can be cancelled and restored with its original frozen ledger | [Chromium 통과, WebKit 통과](https://github.com/andrew427dev/Notch/actions/runs/48579111480/job/149268064863) |
| E31 | [round](../../e2e/round.spec.ts) · two tabs keep the stored score and let the player discard or explicitly retry a conflicting draft | [Chromium 통과, WebKit 통과](https://github.com/andrew427dev/Notch/actions/runs/48579111480/job/149268064863) |
| E32 | [audit-followup](../../e2e/audit-followup.spec.ts) · late backup file cannot replace a newer preview or reappear after cancellation | [Chromium 통과, WebKit 통과](https://github.com/andrew427dev/Notch/actions/runs/48579111480/job/149268064863) |
| E33 | [ux-release](../../e2e/ux-release.spec.ts) · initial storage refusal offers a safe retry without clearing existing data | [Chromium 통과, WebKit 통과](https://github.com/andrew427dev/Notch/actions/runs/48579111480/job/149268064863) |
| E34 | [brand](../../e2e/brand.spec.ts) · photo setup and active round home use actual saved progress | [Chromium 통과, WebKit 통과](https://github.com/andrew427dev/Notch/actions/runs/48579111480/job/149268064863) |
| E35 | [input-position](../../e2e/input-position.spec.ts) · direct/restored entry pins a recovered hole through direct input, reload, and another-tab refresh | [Chromium 통과, WebKit 통과](https://github.com/andrew427dev/Notch/actions/runs/48579111480/job/149268064863) |
| E36 | [library-followup](../../e2e/library-followup.spec.ts) · reuse previews historical preset rules and creates new blank IDs without changing the source | [Chromium 통과, WebKit 통과](https://github.com/andrew427dev/Notch/actions/runs/48579111480/job/149268064863) |
| E37 | [result-sharing](../../e2e/result-sharing.spec.ts) · sharing is previewed, anonymized, copied locally and saved as a PNG | [Chromium 통과, WebKit 통과](https://github.com/andrew427dev/Notch/actions/runs/48579111480/job/149268064863) |
| E38 | [photo-followup](../../e2e/photo-followup.spec.ts) · crop keyboard controls use the displayed rotated image coordinates and score fields name their cell | [Chromium 통과, WebKit 통과](https://github.com/andrew427dev/Notch/actions/runs/48579111480/job/149268064863) |
| E39 | [design-state-captures](../../e2e/design-state-captures.spec.ts) · capture reusable configuration, result sharing and crop editing at 390px | [Chromium 통과, WebKit 통과](https://github.com/andrew427dev/Notch/actions/runs/48579111480/job/149268064863) |
| E40 | [design-state-captures](../../e2e/design-state-captures.spec.ts) · capture reusable configuration, result sharing and crop editing at 1360px | [Chromium 통과, WebKit 통과](https://github.com/andrew427dev/Notch/actions/runs/48579111480/job/149268064863) |

## 초기 후보 실제 화면 검토

[실행 48558377133](https://github.com/andrew427dev/Notch/actions/runs/48558377133)의 [responsive-screen-qa artifact](https://github.com/andrew427dev/Notch/actions/runs/48558377133/artifacts/16411338923)에 포함된 **18개 PNG를 직접 열어 확인**했다. Chromium, 390×844 CSS px 다크 / 1360×830 CSS px 라이트의 9개 경로(설정·룰·입력·결과·사진·프리셋·기록·백업·통계)다. 이미지 픽셀은 DPR 2.625로 저장되어 CSS 크기와 다르다.

- 설정 요약과 3개 이동 버튼, 고급 규칙 요약과 접힌 계산 예시, 모바일 입력의 미입력/저장 구분, 잠정 결과의 계속 입력 우선순위를 확인했다.
- 넓은 화면의 코스/선수 2열, 전체 스코어카드와 입력의 분리, 사진 선택/교정 영역, 프리셋 목록/기본 게임, 기록/관리 및 백업 2열이 겹치지 않는다. 테이블 내부 가로 스크롤과 문서 전체 가로 넘침은 구분했다.
- **390px 기록 날짜 필드가 부모보다 넓어 우측 여백을 침범**하는 문제를 발견했다. 날짜 입력의 최소 너비를 제한하고 420px 이하 기록 필터는 1열로 수정했다. 기존 390/1360/320px 시나리오에 부모 경계와 실제 날짜 입력 단언을 추가했다. 후속 `253f042`의 390/1360px 이미지와 320/390/1360px 날짜 경계·입력 단언 통과로 개선을 확인했다.
- 통계 캡처는 확정 기록 없는 상태, 사진 캡처는 파일 선택 전 상태이며, 결과 캡처는 2명·18홀 중 1홀의 잠정 상태다. 화면 아래 내용과 OS 파일 선택 UI, 모든 50개 시안 상태를 이 18장으로 검증했다고 주장하지 않는다.
- 초기 실행의 5개 실패(320px 긴 이름 공유 2, WebKit 사진 영역 편집 1, 접힌 룰 예시 검사 위치 2)는 당시 결과다. 후속 `253f042` 결과는 아래에 별도로 기록하며 이 18개 대표 캡처의 정상 표시로 실패를 상쇄하지 않는다.

## 후속 후보 `253f042` 실제 화면 검토 · 이전 실행

이 절은 당시 239/242 실행의 판정이다. 아래 `cb70f69` 결과가 이후 후보의 상태이며 두 실행을 섞어 통과로 세지 않는다.

[실행 결과](https://github.com/andrew427dev/Notch/actions/runs/48568270853)와 [responsive-screen-qa artifact](https://github.com/andrew427dev/Notch/actions/runs/48568270853/artifacts/16418735161)의 **49개 PNG**를 확인했다. **30장은 직접 열어 검토**했고, **19장은 이전 독립 검토본과 SHA-256이 완전히 같은 파일**임을 확인해 그 판정을 연결했다. 49장은 공통 9개 경로의 18장, 재사용·공유·영역 편집 관련 15장, 보호·복구 8개 상태의 양 엔진 16장이다. 고유 Figma 상태 49개를 모두 실제 앱에서 재생했다는 뜻은 아니다. 파일별 해시·검토 방식·이전 실행은 JSON `browserTrace.visualReview.files`에 기록했다.

- 390px 기록 날짜 필드는 1열로 배치되어 우측 여백 안에 들어오며 1360px 2열도 부모 경계 안에 들어온다. 기존 320/390/1360px 회귀의 날짜 경계·편집 값 검사가 통과했다.
- 재사용 미리보기의 4명·9홀 유지, 선수·핸디·현재 라운드 룰 설명을 확인했다. 390px 대화상자는 내부 스크롤을 사용하므로 한 장에서 하단 행동 전체를 봤다고 세지 않는다.
- 공유 이미지 4장은 잠정 1/9홀, `+6 / +2 / -2 / -6 P`, 상대별 6개 방향과 금액, 실제 지급과 다른 장부라는 설명을 포함한다. 일부 페이지 미리보기는 뷰포트 아래가 잘리지만 생성 이미지 자체는 별도 캡처로 확인했다.
- 1360px 양 엔진 및 Chromium 390px 영역 편집은 네 손잡이·키보드 왼쪽 위 1% 상태를 확인했다. **WebKit 390px 크롭은 33px 문서 가로 넘침 단언 실패로 캡처가 생성되지 않았다.** 이미지 1장 누락을 통과로 세지 않는다.
- [실패 evidence](https://github.com/andrew427dev/Notch/actions/runs/48568270853/artifacts/16418020817)의 3개 화면도 확인했다. WebKit 크롭 2건은 `scrollWidth 423 / viewport 390`, 긴 이름 8명 공유 1건은 `340 / 320`으로 실패했다. 이미지는 보이는 영역이 맞아도 브라우저의 전체 가로 넘침을 반박하지 않는다. 후속 수정 후보에서 다시 확인한다.
- 고정 하단 메뉴·주 행동이 `fullPage` 캡처의 본문 중간에 겹쳐 찍히는 경우가 있다. 캡처만으로 실제 스크롤 중 가림·클릭·초점 접근성을 완료했다고 판단하지 않는다. 특히 복원 완료 문구가 가려진 `95:1491`의 문구 시각 판정은 보류하고 기능 단언 통과와 구분했다.

| 신규 대표 시안 | 실제 이미지 파일 | 단언·시각 판정 |
|---|---|---|
| 131:1701 구성 재사용 | `mobile-{chromium,webkit}-{390,1360}-reuse-preview.png` 4장 | E36 기능 단언 양 엔진 통과. E39/E40의 재사용 단계와 이미지 확인. 390px 모달 내부 스크롤 범위 구분 |
| 131:1722 결과 공유 | `mobile-{chromium,webkit}-{390,1360}-share-{preview,image}.png` 8장 | E37 기능 단언 양 엔진 통과. E39/E40 공유 단계와 실제 생성 이미지 확인. 긴 이름 8명 320px 별도 회귀 실패와 구분 |
| 131:1745 영역 편집 | `mobile-chromium-390-crop-editor.png`, `mobile-{chromium,webkit}-1360-crop-editor.png` 3장 | E40 양 엔진 통과. E38/E39 WebKit 390px 가로 넘침 실패와 누락 이미지 1장을 명시 |

| Figma 상태 | 실제 캡처 경로 | 캡처 검사·결과 | 확인한 내용과 한계 |
|---|---|---|---|
| 86:1315 | `#/setup` | [E26 양 엔진 통과](https://github.com/andrew427dev/Notch/actions/runs/48568270853/job/149229398043) · `state-86-1315-mobile-{chromium,webkit}.png` | 이미 시작한 라운드 안내·이어 열기·새 라운드 CTA 확인. 기존 시작 기록의 합성 데이터이며 모든 초안 재진입 조합은 아님 |
| 86:1332 | `#/live/{id}` | [E27 양 엔진 통과](https://github.com/andrew427dev/Notch/actions/runs/48568270853/job/149229398043) · `state-86-1332-mobile-{chromium,webkit}.png` | 환산 범위 경고·원본 백업·환산율 0 복구 사본 CTA 확인. 시안은 result 경로, 캡처는 live 경로의 동일 보호 기능. 두 경로 배치 동일성은 미검증 |
| 86:1350 | `#/backup` | [E28 양 엔진 통과](https://github.com/andrew427dev/Notch/actions/runs/48568270853/job/149229398043) · `state-86-1350-mobile-{chromium,webkit}.png` | 0개 추가·이미 같은 기록 안내·병합 확인 비활성 확인. fullPage 이미지의 고정 하단 메뉴 중첩은 별도 스크롤 접근성 검증으로 세지 않음 |
| 91:1337 | `#/home → error boundary` | [E29 양 엔진 통과](https://github.com/andrew427dev/Notch/actions/runs/48568270853/job/149229398043) · `state-91-1337-mobile-{chromium,webkit}.png` | 오류 제목 초점 표시·원본 보존 설명·3개 복구 행동 확인. 렌더 오류 주입이며 모든 오류 유형을 보장하지 않음 |
| 91:1346 | `#/backup` | [E29 양 엔진 통과](https://github.com/andrew427dev/Notch/actions/runs/48568270853/job/149229398043) · `state-91-1346-mobile-{chromium,webkit}.png` | 손상 제목 대체 문구·바뀌는 기록 1개·영향 펼침·백업/취소/교체 CTA 확인. 합성 손상 기록. fullPage 이미지의 고정 메뉴 중첩으로 조작 가능 여부를 확정하지 않음 |
| 95:1491 | `#/backup` | [E28 양 엔진 통과](https://github.com/andrew427dev/Notch/actions/runs/48568270853/job/149229398043) · `state-95-1491-mobile-{chromium,webkit}.png` | 복원 시각과 복원 전 보관본 항목 확인; 완료 문구 시각 판정 보류. 완료 문구가 fullPage 캡처에서 고정 하단 메뉴와 겹침. 복원 동작은 E28 단언 통과이며 모든 뷰포트 가림 검증은 아님 |
| 95:1507 | `#/live/{copyId}` | [E27 양 엔진 통과](https://github.com/andrew427dev/Notch/actions/runs/48568270853/job/149229398043) · `state-95-1507-mobile-{chromium,webkit}.png` | 환산 복구 사본 제목·17번 홀·16/18 진행률·미입력 2명 CTA 확인. 시안의 결과 경로와 다른 live 복구 사본. 원본과 사본 연결은 E27 데이터 단언으로 확인 |
| 95:1619 | `#/backup` | [E29 양 엔진 통과](https://github.com/andrew427dev/Notch/actions/runs/48568270853/job/149229398043) · `state-95-1619-mobile-{chromium,webkit}.png` | 내보내기 요청 시각·요청 내용과 현재 기록 일치 설명 확인. E29가 캡처 생성, E17/E29가 다운로드 내용 검사. 고정 메뉴에 가려진 문구는 시각 판정에서 제외; 기기 파일 앱 저장은 자동 시험 범위 밖 |

양 엔진 16개 보호·복구 PNG는 위 artifact에 포함된다. 86:1332·95:1507은 결과 경로 시안에 대응하는 보호 행동을 **live 경로에서** 재생했으며 결과 화면 전체 배치 동일성을 주장하지 않는다. 95:1619의 캡처 생성 위치는 E29이고 별도 최신 기록 다운로드 단언은 E17이므로 대응표에 둘 다 연결했다.

OCR 품질 근거에서 기울어진 표본을 언급할 경우 **기울기+우측 하단 일부 잘림 합성 표본**으로 한정한다. 이 표본의 결과는 모든 기울어진 실물 카드의 정확도를 뜻하지 않는다. 이 디자인 캡처의 합성 카드와 OCR 품질 시험 표본도 구분한다.

## 후속 후보 `cb70f69` 실제 화면 검토 · 캡처 시점의 결과

이 절의 화면과 241/242 판정은 `cb70f69` 실행 당시 결과다. 최종 `04f8db1`의 242/242 통과를 이 캡처 실행에 소급하지 않는다.

[실행](https://github.com/andrew427dev/Notch/actions/runs/48574432743) · [작업 로그](https://github.com/andrew427dev/Notch/actions/runs/48574432743/job/149251174381) · [responsive-screen-qa artifact](https://github.com/andrew427dev/Notch/actions/runs/48574432743/artifacts/16420976174) · 소스 `cb70f695e06ed7abde2c3bd146d5320960dd5734`.

**50개 PNG** 중 이전 `253f042`와 SHA-256이 같은 **34장**은 기존 독립 검토 판정을 연결했고, **변경 15장과 신규 1장, 총 16장**을 직접 열어 확인했다. 구성은 공통 화면 18장, 재사용·공유·영역 편집 16장, 보호·복구 8개 상태의 양 엔진 16장이다. 이 수는 고유 Figma 50개 상태의 실제 앱 전체 재생 수가 아니다. 파일별 해시·검토 방식은 JSON `browserTrace.visualReview.files`, 이전 판정은 `visualReviews`에 보존했다.

| 범위 | 이번 결과 | 확인 내용과 한계 |
|---|---|---|
| 전체 자동 회귀 | 241/242 통과, E17 Chromium 60초 시간 초과 | WebKit 전체 통과. 이 후보 전체를 배포 통과로 세지 않음 |
| 구성 재사용 `131:1701` | 4개 PNG, E36/E39/E40 양 엔진 통과 | 1360px 양 엔진 변경본에서 가져올 설정 4개·4명·9홀·원래 룰·취소/설정 열기 확인. 390px 2장은 이전과 같은 바이트이며 모달 내부 스크롤 한계 유지 |
| 결과 공유 `131:1722` | 8개 PNG, E37/E39/E40 양 엔진 통과 | 8장은 이전과 같은 바이트. 기존 320px 긴 이름 8명 WebKit 넘침 회귀도 이번에 통과 |
| 영역 편집 `131:1745` | 4개 PNG, E38/E39/E40 양 엔진 통과 | WebKit 390px 신규 이미지를 포함한 4장 직접 검토. 네 손잡이·왼쪽 위 초점·1/0/100/100%·회전 0·안내/읽기 CTA의 화면 내 배치 확인 |
| 공통 결과 화면 | 390/1360px 변경본 2장 | 선택 화살표와 이름이 필드 안에 표시됨. 잠정 결과·이어 입력·미입력 홀·확정 비활성 정보 위계 유지 |
| 보호·복구 상태 | 양 엔진 16개 PNG, E26–E29 통과 | 변경 8장 직접 검토, 동일 8장 이전 판정 연결. 아래 경로 차이와 캡처 가림 한계를 유지 |

변경 파일은 `1360-result.png`, `390-result.png`, Chromium 390px/1360px 및 WebKit 1360px `crop-editor`, 양 엔진 1360px `reuse-preview`, 양 엔진 `state-86-1350`, `state-91-1346`, `state-95-1491`, `state-95-1619`의 15장이다. 신규 파일은 `mobile-webkit-390-crop-editor.png`이다. 재사용/백업 화면의 실행 시각 차이는 예상되는 동적 값으로 구분했다. 이번 변경분에서 추가 시각 결함은 확인되지 않았다.

| Figma 상태 | 실제 경로·캡처 | 기능 근거·시각 판정 |
|---|---|---|
| 86:1315 | `#/setup` · `state-86-1315-mobile-{chromium,webkit}.png` | [E26 양 엔진 통과](https://github.com/andrew427dev/Notch/actions/runs/48574432743/job/149251174381). 이미 시작한 라운드 안내·이어 열기·새 라운드 CTA 확인. 기존 시작 기록의 합성 데이터이며 모든 초안 재진입 조합은 아님 |
| 86:1332 | `#/live/{id}` · `state-86-1332-mobile-{chromium,webkit}.png` | [E27 양 엔진 통과](https://github.com/andrew427dev/Notch/actions/runs/48574432743/job/149251174381). 환산 범위 경고·원본 백업·환산율 0 복구 사본 CTA 확인. 시안은 result 경로, 캡처는 live 경로의 동일 보호 기능. 두 경로 배치 동일성은 미검증 |
| 86:1350 | `#/backup` · `state-86-1350-mobile-{chromium,webkit}.png` | [E28 양 엔진 통과](https://github.com/andrew427dev/Notch/actions/runs/48574432743/job/149251174381). 0개 추가·이미 같은 기록 안내·병합 확인 비활성 확인. fullPage 이미지의 고정 하단 메뉴 중첩은 별도 스크롤 접근성 검증으로 세지 않음 |
| 91:1337 | `#/home → error boundary` · `state-91-1337-mobile-{chromium,webkit}.png` | [E29 양 엔진 통과](https://github.com/andrew427dev/Notch/actions/runs/48574432743/job/149251174381). 오류 제목 초점 표시·원본 보존 설명·3개 복구 행동 확인. 렌더 오류 주입이며 모든 오류 유형을 보장하지 않음 |
| 91:1346 | `#/backup` · `state-91-1346-mobile-{chromium,webkit}.png` | [E29 양 엔진 통과](https://github.com/andrew427dev/Notch/actions/runs/48574432743/job/149251174381). 손상 제목 대체 문구·바뀌는 기록 1개·영향 펼침·백업/취소/교체 CTA 확인. 합성 손상 기록. fullPage 이미지의 고정 메뉴 중첩으로 조작 가능 여부를 확정하지 않음 |
| 95:1491 | `#/backup` · `state-95-1491-mobile-{chromium,webkit}.png` | [E28 양 엔진 통과](https://github.com/andrew427dev/Notch/actions/runs/48574432743/job/149251174381). 복원 시각과 복원 전 보관본 항목 확인; 완료 문구 시각 판정 보류. cb70 fullPage에서도 Chromium 완료 문구 일부와 WebKit 완료 문구가 고정 메뉴에 가려짐. 시각 판정 보류. E28 기능 단언 통과는 별도 근거이며 모든 뷰포트 가림 검증은 아님 |
| 95:1507 | `#/live/{copyId}` · `state-95-1507-mobile-{chromium,webkit}.png` | [E27 양 엔진 통과](https://github.com/andrew427dev/Notch/actions/runs/48574432743/job/149251174381). 환산 복구 사본 제목·17번 홀·16/18 진행률·미입력 2명 CTA 확인. 시안의 결과 경로와 다른 live 복구 사본. 원본과 사본 연결은 E27 데이터 단언으로 확인 |
| 95:1619 | `#/backup` · `state-95-1619-mobile-{chromium,webkit}.png` | [E29 양 엔진 통과](https://github.com/andrew427dev/Notch/actions/runs/48574432743/job/149251174381). E29 내보내기 요청 시각과 현재 기록 일치 설명 확인; WebKit에서 가려진 문구는 시각 판정 제외. 캡처는 E29 양 엔진 통과로 생성. 별도 E17 최신 다른 창 기록 백업·복원은 Chromium 60초 시간 초과, WebKit 통과. E29 화면으로 E17 실패를 상쇄하지 않음. 기기 파일 앱 저장은 자동 시험 범위 밖 |

86:1332·95:1507은 Figma 결과 화면의 보호 행동을 live 경로에서 재생한 자료다. 95:1619의 PNG는 **E29**에서 생성됐고, 별도 **E17**의 다른 창 최신 기록 백업·복원 Chromium 실패를 이 캡처로 통과 처리하지 않았다. 95:1491의 복원 완료 문구는 이번 fullPage 이미지에서도 고정 메뉴에 가려져 문구 시각 판정을 보류했다. E28의 복원 기능 단언 통과와 실제 뷰포트의 스크롤·초점·클릭 가림 검증을 구분한다.

OCR 품질 근거는 **기울기+우측 하단 일부 잘림 합성 표본**에 한정하며 모든 기울어진 실물 카드의 인식 정확도로 일반화하지 않는다. 디자인 캡처의 합성 표도 별도 자료다.

## 최종 후보 `04f8db1` 확인과 시각 근거 연결

[최종 실행](https://github.com/andrew427dev/Notch/actions/runs/48579111480)의 `completed/success`를 GitHub API에서 확인했다. 소스는 `04f8db1fd04ef57f9b532f66b37392f75e199794`이며 단위·통합 **137/137**, 브라우저 **242/242**, 구버전 복원 **2/2**를 통과했다. 브라우저 결과 JSON에서 E17을 포함한 위 카탈로그 40개 검사의 양 엔진 80건을 다시 대응했다. 설정 검사·후보 포장·PR 게이트도 성공했다.

| 구분 | 근거 | 판정 |
|---|---|---|
| 시각 검토 원본 | `cb70f69`, 실행 48574432743, artifact 16420976174 | PNG 50장: 직접 16장 + 이전과 SHA 동일 34장. 캡처 당시 회귀 241/242와 E17 시간 초과 유지 |
| 최종 기능 검사 | `04f8db1`, [실행 48579111480](https://github.com/andrew427dev/Notch/actions/runs/48579111480), [측정 artifact](https://github.com/andrew427dev/Notch/actions/runs/48579111480/artifacts/16421738299) | 브라우저 242/242, E17 양 엔진 통과. 이전 실패를 삭제하지 않고 후속 성공으로 연결 |
| 앱 배포 자산 | cb70/04f8 보존·성능 JSON의 candidateBuild 및 최종 build-manifest | 공개 자산 10개와 `_headers`의 SHA-256 11개 모두 동일. 캐시 버전 `golf-ledger-50074f83e8061e26` 동일 |
| 최종 화면 artifact | [16421977697](https://github.com/andrew427dev/Notch/actions/runs/48579111480/artifacts/16421977697) | 존재·해시는 확인했다. 이번 단계에서 전체를 다시 열거나 이전 50장과 픽셀 동일하다고 판정하지 않음 |
| 운영 배포 | 후보 검사와 별도 단계 | 캡처 검토 당시 운영은0.2.8. 후속0.3.0 배포·공개 검증은 [운영 QA](release-0.3.0.md)에서 별도 판정 |

E17의 기존 대기는 이름이 같은 heading을 찾았는데, 저장이 끝나기 전에도 편집기의 **H2**에 그 이름이 나타날 수 있었다. [13867f1](https://github.com/andrew427dev/Notch/commit/13867f1)은 `#/presets`로 이동한 뒤 저장 목록의 **H3 카드**가 보일 때까지 기다리도록 바꿨다. [04f8db1](https://github.com/andrew427dev/Notch/commit/04f8db1)은 프리셋 가져오기 경쟁 검사 준비 단계에도 같은 완료 조건을 적용했다. 다른 창 최신 기록·백업 내용·독립 복원·가져오기 경쟁의 검증 내용은 유지했고 제한 시간을 늘리지 않았다. `cb70f69..04f8db1` 변경 파일은 이 E2E 두 파일뿐이다.

따라서 최종 기능 통과와 기존 시각 근거를 연결할 수 있지만, 저장소 커밋·manifest 식별값과 실행 시점은 구분한다. 고정 메뉴가 겹친 fullPage 캡처, 모달 내부 스크롤, 결과/live 경로 차이, 모든 50개 Figma 상태의 실제 앱 전체 재생 및 실기기 미검증 한계는 남는다. OCR 근거도 **기울기+우측 하단 일부 잘림 합성 표본**의 범위를 넘기지 않는다.

## 남은 실제 검증

- 최종 후보 `04f8db1`는 242/242 브라우저 회귀와 2/2 구버전 복원을 통과했다. 독립 시각 근거는 같은 앱 배포 자산을 가진 cb70의 PNG 50장 대조다. 운영 배포와 배포 후 검증은 별도 절차이며 이 문서로 완료 처리하지 않는다.
- 50개 상태의 모든 실화면·확대·초점 복귀·동적 오류 조합을 독립 대조한 결과는 아직 아니다.
- 실제 Chrome의 설정·입력·결과·백업·영역 편집 키보드와 200%/400% 결과·백업 조작은 별도 실행 기록으로 확인했다. 사진 타수 셀 승인과 모든 상태·배율 조합은 이 검증에 포함되지 않는다.
- 실제 사용자에게 저장/이동, 받을/줄 방향, 잠정/확정 구분을 설명하게 하는 이해도 시험은 미수행이다.
- 실기기 터치·가상 키보드·VoiceOver/TalkBack·야외 가독성·설치 후 종료/복원은 A8에서 마지막에 검증한다.


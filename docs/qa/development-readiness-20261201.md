# Notch 개발 전면 재검토 · 2026-12-01 KST

검토 대상은 실제 운영 v015, PR #3의 정확한 소스, GitHub Actions 실행·청구·산출물, 제품 명세, Figma와 기기별 QA다. 11월 인계문의 보류 항목은 12월 1일 실행 기록과 대조했다. 이번 감사에서는 제품 소스, 운영 배포, 저장소 보호 설정 또는 개인 데이터를 변경하지 않았다.

## 현재 기준

| 대상 | 확인한 상태 | 근거 |
|---|---|---|
| 운영 | Cloudflare Pages 프로젝트 notch, v015, 앱 0.2.0 / 엔진 2.1.0. 배포 소스 `c0012746e6f48d5091a0684c133cee064181b913`, 릴리스에 기록된 배포 ID `8a510a76-8f82-4085-a489-6706f0686855`. 18:57 KST에 공개 자산을 다시 GET해 확인 | [운영 앱](https://notch-ave.pages.dev/) · [릴리스 명세](https://github.com/andrew427dev/Notch/blob/c9f417a2ddb99314734726da42c5c4d51bbcc4de/docs/releases/v015-notch-address.json) |
| main | `c9f417a2ddb99314734726da42c5c4d51bbcc4de`. PR #1·#2 병합. 실제 배포 소스 이후 변경 파일은 문서·워크플로·검증 설정 및 시험이다 | [운영 소스와 main 비교](https://github.com/andrew427dev/Notch/compare/c0012746e6f48d5091a0684c133cee064181b913...c9f417a2ddb99314734726da42c5c4d51bbcc4de) |
| PR #3 | Ready for review, 미병합. `maintenance/quality-20261128`의 `06d5d3506660ea1c5e5d05e4072306c454fd3f9b`, 앱 0.2.4 / 엔진 2.1.1. main보다 11커밋 앞, 뒤처진 커밋 0, 변경 경로 102개. 작업 트리 `fix/reliability-20261201`도 같은 HEAD, 추적/미추적 변경 없음 | [PR](https://github.com/andrew427dev/Notch/pull/3) · [소스](https://github.com/andrew427dev/Notch/commit/06d5d3506660ea1c5e5d05e4072306c454fd3f9b) |
| GitHub Actions | 12월 사용 기간에 계정 청구 화면에서 Actions 컴퓨팅 포함액 $18.00 중 $3.00 사용, 잔여 $15.00, Actions 추가 청구 표시 $0. 조회 당시 대기·실행 중인 워크플로 각 0 | [계정 청구 화면](https://github.com/settings/billing) · [실행 목록](https://github.com/andrew427dev/Notch/actions) |

## 완료한 검증과 적용 버전

- **운영 주소.** 1개 origin에 대해 Chromium과 WebKit 각 22개, 총 44/44. 입력·계산·저장·재열기·백업 복원을 포함한다. 홈과 새 라운드 화면은 두 브라우저에서 네트워크 차단을 확인한 뒤 다시 열었다. 이번 재조회에서는 공개 자산 10개 응답, MIME, SHA-256과 참조, 홈 응답의 보안 헤더 4개, SW 캐시 `golf-ledger-ca617a15df9f4222`가 v015와 일치했다. [운영 실행](https://github.com/andrew427dev/Notch/actions/runs/46613662841) · [지문](https://github.com/andrew427dev/Notch/blob/aa37867c13f136a51a7ccebb8b7774af6342e7b6/docs/qa/evidence/v015-production-http-20261201.json)
- **후보 소스.** Ubuntu 단위·통합 94/94, Chromium·WebKit 132/132, 타입·빌드·의존성 검사·포장·PR 게이트 성공. 이번 감사에서는 같은 HEAD의 Mac Node 22.23.2 단위·통합을 별도 재실행해 94/94를 확인했다. [후보 실행](https://github.com/andrew427dev/Notch/actions/runs/46613600395)
- **iOS Simulator.** 운영 주소에서 iPhone 17 Pro, iOS 26.2, XCTest 1/1. Safari 홈 추가 → 설치 아이콘 → 독립 실행 → 새 라운드 시작 화면. 검사 소스는 `c2caaf3`, 이후 최종 후보까지의 차이는 v015 브라우저 시험이다. [설치 실행](https://github.com/andrew427dev/Notch/actions/runs/46611043462/job/142516067997)
- **보관물.** Mac에서 최종 후보를 다시 다운로드했다. Actions 바깥 ZIP 150,796바이트, SHA-256 `95e8fdf3989b7c3382048edf7300a761944a7a52f2c582dbf2460a0d73b89985`. 안쪽 앱 ZIP 149,633바이트, SHA-256 `10738c3be44a62d68c9c7c06bd5445102c9dafe8f84d97fde0770f4df6cb51fd`. 명세의 소스·버전, ZIP 목록·CRC 및 파일 11개의 SHA-256 일치. 후보 아티팩트 표시 만료는 **12월 3일 18:19 KST**. v015는 별도 장기 보관 릴리스가 있다. 후보의 비공개 원격 장기 보관은 남았다. [후보 아티팩트](https://github.com/andrew427dev/Notch/actions/runs/46613600395/artifacts/15470925395) · [v015 보관본](https://github.com/andrew427dev/Notch/releases/tag/v015-notch-address)
- **기능과 데이터 보호.** 필드·스크린 2–8명 개인전, 9/18홀, Gross·Net·파 대비, 스트로크·스킨스·매치·나소·스테이블포드, 게임별 배판과 보너스·후핸디·한도, 프리셋 버전 및 라운드 룰 스냅샷, 홀별 장부, 정정 사본, 통계, 로컬 백업을 제공한다. 미입력 E는 현재 홀 명시 저장 시 파로 확정하고 Gross 0은 거부한다. 미래 홀과 미승인 사진 후보는 미입력으로 유지한다. 후보에서 두 탭 충돌 선택, 해당 셀만 실행 취소, 손상 기록 복구, 역순 정정 이력 복원·집계 및 2.1.1의 순수 매치 정산을 개선했다. [PRD](https://github.com/andrew427dev/Notch/blob/06d5d3506660ea1c5e5d05e4072306c454fd3f9b/docs/PRD.md) · [룰 명세](https://github.com/andrew427dev/Notch/blob/06d5d3506660ea1c5e5d05e4072306c454fd3f9b/docs/RULE_SPEC.md)
- **스크린 카드 근거.** 이전 0.2.4 중간 소스 `2b3189a`의 분리된 Mac Chrome에서 사용자가 준 실제 캡처 1장을 제품 입력과 Worker·IndexedDB로 검사했다. 파·상대타·총타 각 18/18, 전반 43 + 후반 37 = 80. 승인 전과 상대 선수의 칸은 미입력, 승인·재열기 후 기록 유지. File/DataTransfer 입력을 사용했다. 실제 OS 사진 선택과 다양한 양식의 성능은 별도다. [카드 QA 기록](https://github.com/andrew427dev/Notch/blob/aa37867c13f136a51a7ccebb8b7774af6342e7b6/docs/qa/device-photo-checklist.md)
- **Figma.** 원본의 1차 확정 UI·브랜드·후속 UX 페이지를 확인했다. 후속 UX 페이지에는 36개 화면·상태, 공통 Variant 세트 3개, 별도 컴포넌트 8개가 있다. 손상 복구·복원 미리보기·두 탭 충돌이 포함된다. 이 36개는 한 페이지의 집계다. 프레임 또는 하위 요소에 명시적 프로토타입 반응이 있는 화면은 22개였고 14개에는 없다. 정적 상태와 클릭 동선을 구별해 검수해야 한다. [Figma UX 원본](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=72-223)

## 재현한 결함과 남은 검수

| 우선 | 대상·증상 | 확인 범위와 수정 기준 |
|---|---|---|
| 1 | **프리셋이 사라진 초안으로 만든 라운드는 자기 백업을 복원할 수 없음. 운영·후보 공통** | 개인 프리셋으로 라운드 설정 → 해당 프리셋이 없는 유효 백업으로 전체 교체 → 남겨둔 초안으로 라운드 시작 → JSON 내보내기는 성공 → 동일 JSON 재입력은 `프리셋 버전 누락`으로 전체 거부. v015와 0.2.4의 실제 함수·가상 기록으로 각각 재현했다. v015에서 원래 프리셋을 유지한 대조군은 성공했다. 실사용 데이터 손실 보고는 없다. 생성 트랜잭션에서 최신 보관함의 프리셋 버전과 스냅샷 일치를 확인하고 사라지거나 바뀐 참조를 처리해야 한다. 기존에 생성된 영향 기록의 복구 방법도 필요하다. 같은 ID·버전에 다른 룰이 복원된 경우, 정상 대조군, 복원 후 새 백업 왕복을 회귀에 포함한다. [후보 생성](https://github.com/andrew427dev/Notch/blob/06d5d3506660ea1c5e5d05e4072306c454fd3f9b/src/app.tsx#L210) · [복원 처리](https://github.com/andrew427dev/Notch/blob/06d5d3506660ea1c5e5d05e4072306c454fd3f9b/src/records.ts#L135) · [운영 생성](https://github.com/andrew427dev/Notch/blob/c0012746e6f48d5091a0684c133cee064181b913/src/app.tsx#L151) |
| 2 | **후보에서 2.1.1 라운드를 만든 뒤 v015로 롤백하면 홈이 중단될 수 있음** | 실제 소스와 가상 데이터로 테스트했다. 0.2.4가 2.1.0 확정 장부를 보존한다. 반대 방향으로 혼합 백업을 v015에 가져오면 지원하지 않는 엔진 오류로 전체 복원이 거부된다. 최신 진행 라운드가 2.1.1인 데이터로 v015 홈 컴포넌트를 렌더하면 예외로 중단된다. 동일 데이터로 백업 컴포넌트는 다운로드 버튼을 렌더했고 v015 함수의 원시 내보내기 → 0.2.4 재복원은 성공했다. 실제 기기에서 이전 탭·설치본이 백업 화면에 도달해 파일을 건지는 경로를 검증해야 한다. 구버전 재배포에 앞서 혼합 기록을 그대로 내보내고 서비스가 복구된 뒤 다시 열 수 있어야 한다. [구버전 엔진](https://github.com/andrew427dev/Notch/blob/c0012746e6f48d5091a0684c133cee064181b913/src/engine.ts#L195) · [구버전 홈](https://github.com/andrew427dev/Notch/blob/c0012746e6f48d5091a0684c133cee064181b913/src/home.tsx#L18) |
| 3 | **운영 v015 화면 전환 직후 첫 입력 유실** | 10P가 기본 1P로 남아 +90P가 +9P가 된 WebKit 실행과 검색어 첫 입력 유실 기록이 있다. Mac Chrome에서도 초점 이동 재현. 후보의 초점 수정·회귀는 통과했다. 운영 44건은 제목 초점 도착 뒤 입력해 값과 저장 결과를 검증한다. 후보 수정 배포 전까지 운영에서 즉시 입력 경로가 남는다. [당시 실행](https://github.com/andrew427dev/Notch/actions/runs/46607942314) · [후보 수정](https://github.com/andrew427dev/Notch/commit/c2caaf3300ba53ddae431546040365dad00632e1) |
| 4 | 설치 도움말 초기 안내 | 후보가 기기 안내를 항상 iOS로 시작한다. Android 사용자는 직접 탭을 바꿔야 한다. Service Worker API가 없으면 상태가 ‘확인 중’에서 끝나지 않는 코드 경로가 있다. 실제 Android와 미지원 환경에서 분기·안내를 검증한다. [도움말](https://github.com/andrew427dev/Notch/blob/06d5d3506660ea1c5e5d05e4072306c454fd3f9b/src/library-screens.tsx#L157) |
| 5 | 문서 기준 버전 | 후보 README·PRD·빌드 명세는 0.2.4다. DEPLOY의 현재 후보 문구는 0.2.3이고 ARCHITECTURE와 DATA_MODEL 도입부에도 이전 후보 표기가 남았다. 이력 섹션의 과거 결과는 유지하고 현재 기준과 새 회귀 링크를 일치시킨다. [배포 문서](https://github.com/andrew427dev/Notch/blob/06d5d3506660ea1c5e5d05e4072306c454fd3f9b/docs/DEPLOY.md#L5) · [아키텍처](https://github.com/andrew427dev/Notch/blob/06d5d3506660ea1c5e5d05e4072306c454fd3f9b/docs/ARCHITECTURE.md#L3) · [데이터 모델](https://github.com/andrew427dev/Notch/blob/06d5d3506660ea1c5e5d05e4072306c454fd3f9b/docs/DATA_MODEL.md#L3) |

**아직 브라우저에서 재현하지 못한 동시 편집 조건.** 두 탭이 같은 프리셋 버전을 편집하면 버전 이력은 남아도 나중 저장한 탭이 먼저 저장한 변경을 빠뜨린 최신 버전을 만들 수 있다. 다른 탭의 코스 저장으로 편집기가 다시 생성될 때 이 탭의 미저장 코스 초안이 유지되는지도 확인할 항목이다. 현재 검토는 코드 경로까지다. 이번 격리 Mac 브라우저 시도는 앱 구동 전에 중단돼 새 통과·실패 시나리오 수에 더하지 않았다. [프리셋 저장](https://github.com/andrew427dev/Notch/blob/06d5d3506660ea1c5e5d05e4072306c454fd3f9b/src/app.tsx#L266) · [코스 편집기](https://github.com/andrew427dev/Notch/blob/06d5d3506660ea1c5e5d05e4072306c454fd3f9b/src/app.tsx#L316)

**사진 교정에서 확인한 표시 누락.** 한 선수 한 홀을 찍은 카드 두 장이 총타 5로 일치하되 각각 PAR4와 PAR5인 경우, 후보 선택·충돌 필터 함수를 가상 입력으로 실행했다. 파가 모호하다고 판정해 적용은 차단되지만 ‘충돌’ 필터에는 해당 칸이 나오지 않았다. 전체 목록에서 찾아야 한다. 필터에서 파 충돌도 볼 수 있게 하고 어느 원본을 고쳐야 하는지 표시해야 한다. 이 조건의 브라우저 조작과 실사진 다중 입력은 미실행이다. [후보 필터](https://github.com/andrew427dev/Notch/blob/06d5d3506660ea1c5e5d05e4072306c454fd3f9b/src/photo.tsx#L83)

## 남은 작업 순서

1. 두 버전에서 재현된 프리셋 초안·백업 결함을 수정한다. 영향을 받았을 가능성이 있는 기존 JSON은 원문을 보존하고, 타수·룰·확정 장부를 바꾸지 않고 복원하는 사례를 검사한다. 수정 검증 전에는 전체 교체 뒤 그 전에 열어 둔 초안을 재개하는 대신 가져온 보관함에서 새 설정으로 시작하는 것이 안전하다.
2. 2.1.0/2.1.1 혼합 기록으로 업데이트·롤백·이전 탭 유지·백업 접근을 격리 브라우저에서 검증한다. 새 엔진 기록을 옛 엔진으로 자동 재계산하지 않는다.
3. 사진 파 충돌, 프리셋과 코스의 동시 편집, Android 설치 도움말을 각각 재현하고 실제 영향에 맞춰 보완한다. 디자인은 회복/충돌 상태에서 완료·취소까지 프로토타입과 구현을 대조한다.
4. 필요한 수정 후 새 커밋에 단위·통합·브라우저 회귀를 수행하고 정확히 그 커밋의 ZIP을 보관한다. 이번에 재해시한 파일은 수정 전 후보의 비교 근거다. v015 롤백 ZIP의 자산 무결성과 새 데이터의 롤백 가능성은 별도로 확인한다.
5. PR 워크플로의 성공/실패는 동작한다. main 규칙은 PR 경유, 검토 대화 해결, 삭제·강제 푸시 제한을 적용 중이다. 해당 워크플로가 main에 들어간 뒤 `Notch PR gate`를 필수 검사로 지정하고 문서 전용/제품 변경 PR 양쪽에서 동작을 확인한다. 제품 출시 시 실제 업로드 ZIP·배포 ID·공개 해시·헤더·오프라인과 릴리스 버전을 한 번 더 대조한다. [브랜치 보호 규칙](https://github.com/andrew427dev/Notch/rules/28458860)
6. 실물 iPhone과 Android에서 홈 설치, 숫자·음수·E 입력 및 키보드 가림, 터치·가로 스크롤·글자 확대, VoiceOver/TalkBack, 비행기 모드 완전 종료→입력·재열기, 파일 앱으로 JSON 저장·복원을 확인한다. 필드 종이 카드 표본은 아직 없고, 다른 스크린 카드·여러 장의 충돌·회전·취소 및 저메모리 단말의 사진 디코딩을 정답표와 대조해야 한다. [실기기 체크리스트](https://github.com/andrew427dev/Notch/blob/aa37867c13f136a51a7ccebb8b7774af6342e7b6/docs/qa/device-photo-checklist.md)
7. 실제 개인 기록의 구주소→신주소 이전은 미확인이다. 주소별 저장소, 열린 입력·사진 교정, IndexedDB `golf-ledger` 및 schema 1을 유지한다. 사진 원본·작성 중 초안은 JSON 백업 대상에서 제외된다. 팀전·여러 방 합산·실시간 공동 입력은 현재 개발 계약 밖의 후속 설계다.

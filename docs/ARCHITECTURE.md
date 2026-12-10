# Notch 구조와 검증 경계

Notch는 React·TypeScript·Vite로 빌드하는 정적 PWA다. 현재 운영 앱 0.2.8은 새 라운드에 엔진 2.1.1을 사용한다. 기존 라운드와 정정 사본은 저장된 엔진으로 계산한다. 이전 운영 v015는 앱 0.2.0과 엔진 2.1.0을 사용했다. [배포 이력](releases/)

| 경계 | 실제 구현 | 실패·보존 정책 |
|---|---|---|
| 순수 계산 | engine.ts, engine-v1-0.ts, engine-v1.ts, engine-v2-0.ts, engine-v2-1.ts | DOM/DB/네트워크 없이 계산. 라운드 engine으로 디스패치, 알 수 없는 버전 거부 |
| 기록 명령 | records.ts, round-write.ts | setScore·컨시드·확정·정정·프리셋·백업 검증. 확정본 직접 수정 금지 |
| 로컬 저장 | storage.ts | IndexedDB library/current, revision 비교, 복원 직전 보관본과 교체 원자성 |
| 입력/표기 | score.ts, ux.ts, app.tsx, score-panels.tsx | Gross/Net/상대타 변환. 명시적 현재 홀 저장만 기본 E 확정 |
| OCR | photo.tsx, ocr.worker.ts, vision.ts | 로컬 이진화·표 경계·숫자 원형 비교. 승인할 때 트랜잭션 안에서 라운드·선수·홀 상태를 다시 대조 |
| 파일 선택 | import-files.ts, backup-reader.ts, library-screens.tsx | 사진·프리셋 크기 제한, 대용량 schema 1 백업 분할 읽기, 사진 파일 해시 중복 제거, 마지막 선택만 미리보기. 취소·이탈 후 늦은 결과 폐기 |
| 화면 오류 | recovery.tsx | 렌더 오류 시 기록 다운로드/복구 경로. 데이터 자동 변경 없음 |
| 앱 셸 | scripts/cache.mjs, public 자산 | 빌드 해시별 캐시. 열린 탭 강제 재로드 없음. 최근 활성화된 이전 캐시 최대 두 개 보존 |
| 배포 검증 | release.mjs, release-assets.mjs, verify-published-assets.mjs | 하나의 릴리스 선택, HTTP·MIME·해시·참조/캐시 자산 누락 검사 |

계산은 최대 8명·18홀 전체 스냅샷으로 다시 시작해 이월·조기 종료 상태 누락을 피한다. 새 라운드 생성 때 규칙을 값 복사하고 과거 리포트를 보존한다. 총합 후핸디의 0.5P는 안전한 반 단위로 검증한다. UI 설명 치환은 저장 결과를 수정하지 않는다.

0.2.8에서는 백업 생성 시 저장소를 다시 읽고 코스 변경 중 점수 초안과 입력 당시 문맥을 보존한다. 세션 초안의 숫자 필드만 NaN으로 복원해 이름을 보존하며, 운영 회귀 실행 조건과 현지 날짜도 보완했다. 구현·검증 결과는 [데이터 보존 수정 기록](qa/data-preservation-20261203.md)에 기록한다.

## 0.3.0 후보의 추가 경계

운영과 별개인 [0.3.0 후보](qa/followup-implementation-20261210.md)는 이전 구성 복사(`round-reuse.ts`), 결과 공유 데이터/렌더(`result-share-data.ts`, `result-share.tsx`), 사진 헤더·영역 편집, 백업 내용 지문(`backup-state.ts`)을 분리한다. 복사한 라운드는 새 ID·오늘 날짜·빈 점수·현행 엔진을 사용하며, 원본의 확정 장부·정정 계보를 변경하지 않는다. 공유 텍스트·이미지는 계산된 report를 읽고 외부 서버에 전송하지 않는다.

`use-library.ts`는 저장 큐·DB 동기화·다시 읽기를 App에서 분리한다. 기존 큐 ref와 commit의 검증·저장·오류 복구 순서를 유지한다. `use-editor-drafts.ts`는 설정·룰 초기 복원과 상태, 별도 호출되는 저장 effects를 담당하고 `use-navigation-events.ts`는 hash/link/beforeunload 구독을 담당한다. mutable ref와 Library→navigation→설정 저장→룰 저장 순서를 유지한다. 점수 전환·이탈 판단·DOM 잠금·복귀 초점 정책은 App에 남긴다. 실제 업데이트·강제 종료 보존 assertion을 먼저 확보한 후 적용했으며, 최종 소스에서 전체 회귀와 보존 검증을 다시 수행한다.

저장 상태와 편집할 홀을 별도로 관리한다. 입력 화면 진입 시 복구 위치를 한 번 고정하며 개별 저장은 홀을 바꾸지 않는다. 다음 홀·파 채움·미입력 이동에서만 명시적으로 이동한다. 백업 상태 표시는 저장소 전체 내용을 다시 읽어 지문을 비교하며 다운로드 요청을 파일 저장 성공으로 표현하지 않는다.

후보 검증 JSON은 원본 빌드 명세를 변경하지 않는다. 성공한 후보 실행·소스·입력 지문·ZIP과 공개 실행이 실제 선택한 최신 명세를 대조한다. 재사용은 완전히 같은 Git tree와 입력 지문에 한정하며 불충분한 근거는 전체 검사를 수행한다. `release-completion.mjs`는 별도 완료 근거와 보관본 재다운로드 해시 검사를 제공한다.

## OCR·자원 경계

현재 OCR은 자체 숫자 인식 워커다. Tesseract, 외부 AI, 언어팩, WASM 다운로드가 없다. 워커를 같은 앱 캐시에 포함한다. 임의 한글 선수명과 모든 양식을 자동 판독하지 않는다. 개인 스크린 카드 경로와 규칙적 표 경로를 구분하고 사람이 행/홀/영역을 확인한다.

운영 0.2.8의 사진은 세션 메모리에서만 유지하며 파일당16MiB·최대12장 제한 뒤 bitmap을 만든다. 0.3.0 후보는 디코딩 전에 헤더를 읽어 파일당24MP·최대변10,000px, 합계48MiB·48MP를 추가로 제한한다. 준비15초·OCR30초 제한과 취소 후 늦은 응답 폐기를 적용하며 판독 이미지는 최대2200px로 축소한다. 이 값은 보수적인 자원 제한이며 모든 실물 기기의 디코딩 메모리 안전을 보장하지 않는다. 합성7종의 정확/오류/누락과 기울기 한계는 [사진 측정](qa/photo-followup-20261210.md)에 기록한다.

## CI와 배포

현재 v019는 단위·통합 104개, 브라우저 182개, 롤백 복원 2개와 의존성 검사를 통과한 동일 CI 산출물을 배포했다. 공개 두 주소의 264/264 회귀·HTTP·오프라인 재실행과 정식 주소의 독립 JSON 복원 검증도 통과했다. [후보 CI](https://github.com/andrew427dev/Notch/actions/runs/47033641411/job/144004467309) · [운영 QA](qa/release-0.2.8.md)

### 12월 1일 검증 이력

일반·공개 검증은 Ubuntu 24.04를 기본으로 사용하고 iOS Simulator는 macOS에서 실행한다. 12월 1일 Ubuntu가 0.2.4 후보의 단위·통합 94건과 브라우저 132건을 통과했다. v015 운영 주소에서 공개 회귀 44건과 iOS 설치 시뮬레이션 1건이 통과했다. 경량 설정 검사는 별도로 YAML·shell·JS와 테스트 수집을 확인한다. [후보 검사](https://github.com/andrew427dev/Notch/actions/runs/46613600395) · [운영 검사](https://github.com/andrew427dev/Notch/actions/runs/46613662841) · [iOS 설치](https://github.com/andrew427dev/Notch/actions/runs/46611043462)

의존성 검사는 high/critical 또는 조회 미완료를 배포 포장 단계에서 차단한다. 테스트는 별도로 계속 실행해 결함 근거를 얻는다. ZIP에는 빌드 manifest를 넣지 않으며 외부 manifest가 소스·환경·lock·ZIP·파일 해시를 기록한다. 검증 전 후보를 운영 릴리스로 등록하지 않는다. [DEPLOY](DEPLOY.md) 참조.

## 후속 경계

팀·여러 방·계정·실시간 동기화 서버는 미구현이다. Firebase 등의 서비스는 확정된 현행 의존성이 아니다. 무료 할당량과 초과 시 로컬 지속 정책을 확인하기 전 활성화하지 않는다.

[2026-11-28 수정 전 문서 이력](https://github.com/andrew427dev/Notch/blob/f5618dfed809925acbf802b4775af17df6cabcd9/docs/ARCHITECTURE.md)은 보존하며, 현재 계약과 구분한다.

## 2026-11-29 UI/UX 0.2.2 개발 후보

[24항목 구현·Figma 대응·직접 검증·미실행 범위](qa/ux-improvements-20261129.md)에 당시 후보의 변경을 기록했다. 당시 운영은 앱0.2.0이었다. 계산 엔진2.1.0·IndexedDB golf-ledger·기존 백업 schema1·확정 장부는 유지한다. 자동 E2E112개 수집은 통과가 아니며 실제 기기·운영 주소 회귀를 대신하지 않는다.
`ux-improvements.ts`는 선수 자리 보존 재배열·사진 승인 영향·룰 설명·소계의 순수 함수다. `navigation-menu.tsx`는 닫기와 포커스, `backup-activity.tsx`는 비필수 로컬 활동 표시를 담당한다.

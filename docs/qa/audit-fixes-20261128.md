# 전면 감사 후 수정 기록 · 2026-11-28

## 대상과 판정 원칙

감사 기준 f5618dfed809925acbf802b4775af17df6cabcd9, 원격 main c9f417a2ddb99314734726da42c5c4d51bbcc4de. 운영 앱은 c001274 / 0.2.0 / 엔진2.1.0 / https://notch-ave.pages.dev/ 이다. 이번 후보는 앱0.2.1, 엔진2.1.0이며 미병합·미배포다. 기존 PR #3의 유지보수 변경 위에 수정과 감사 기록을 합쳐 같은 PR로 검토한다.

이 기록은 개발·유지보수만 다룬다. 기존 범위 밖 산출물은 수정/삭제하지 않았다. 계산 엔진 4개 파일, records.ts, storage.ts와 IndexedDB 이름/schema는 변경하지 않았다. 사용자 개인 브라우저 탭과 실제 기록도 조작하지 않았다.

## 수정 항목

| ID | 변경 파일 | 수정 및 검증 상태 |
|---|---|---|
| A01 | src/ux.ts, app.tsx, home.tsx; tests/audit-followup.test.mjs | 위치 딕셔너리의 own property·정수 범위만 읽음. 기존에 허용된 ID를 바꾸지 않고 다시 열기. 단위 회귀 및 아래 IAB 직접 확인 |
| A01 복구 | src/recovery.tsx, app.tsx; e2e/audit-followup.spec.ts | 렌더 예외 시 기록 다운로드·복구 화면 경로. 데이터 자동 수정 없음. 타입/빌드 통과, 예외 주입 브라우저 실행은 보류 |
| A02 | src/ux.ts, app.tsx; tests/audit-followup.test.mjs | 게임명은 노트 접두/보너스 소유자 경계에서만 치환. 숫자 ID가 타차·단위·배수를 훼손하지 않음. 실제 엔진 출력으로 단위 검증 |
| C01 | scripts/release-assets.mjs, verify-published-assets.mjs; tests/published-assets.test.mjs | MIME의 매체 유형을 정확히 비교. javascript 유사 문자열/잘못된 응답을 거부 |
| C02 | scripts/release.mjs, playwright.published.config.ts, verify-production.yml; tests/release-selection.test.mjs | 숫자 최신 릴리스와 명시 파일을 공통 사용. 동률 거부·관련 없는 JSON 제외. 다음 릴리스에 종속되지 않는 fixture 시험 |
| C03 | scripts/release-assets.mjs; tests/published-assets.test.mjs | HTML/SW/manifest/CSS 참조 누락과 캐시 누락 검사. 실제 dist도 포장 시 대조 |
| C04 | scripts/check-config.mjs, check-config.yml, verify-production.yml | workflow YAML/shell/JS·선택 릴리스 URL/해시/버전/헤더 검사와 테스트 수집. 공유 E2E 경로 포함. 실제 Linux/Swift/브라우저를 통과로 간주하지 않음 |
| R01 | src/import-files.ts, photo.tsx; tests/import-files.test.mjs | 첫 사진 읽기/해시 중에도 이탈 보호. 세대/마운트 검사 후 URL 생성. 지연된 취소 작업 단위 회귀 통과 |
| R03 | src/import-files.ts, library-screens.tsx; tests/import-files.test.mjs | 마지막 파일 선택만 유효, 취소/이탈 후 늦은 결과 폐기, 읽는 파일명·선택 자료 표시. 지연 경쟁 단위 회귀 통과 |
| R04 일부 | scripts/audit-dependencies.mjs, verify.yml; tests/dependency-audit.test.mjs | high/critical과 조회 오류/시간 초과를 포장 전 차단. 실제 최신 advisory 조회는 아직 미검증, 브랜치 보호 설정은 미변경 |
| R05 일부 | scripts/build-context.mjs, build.mjs, package-release.mjs; tests/build-context.test.mjs | 빌드 전후 소스 지문과 dist를 기록, 포장 때 HEAD/입력/자산 대조. 다른 소스의 오래된 dist 오귀속을 거부. 실제 장기 ZIP 보존은 별도 미완료 |
| D01–D05 | PRD, RULE_SPEC, DATA_MODEL, ARCHITECTURE, PROJECT_STATUS, ROADMAP, DEPLOY, TEST_MATRIX, BRAND, UI_UX_V3, README | 2–8인·엔진2.1·반 포인트·실제 백업 필드·자체OCR·현행 URL/범위를 정리. 초기 계획은 고정 Git 이력 링크로 보존 |

## 실제 실행 결과

- **Node22.23.2 단위·통합 65/65 통과.** A01/A02는 원래 식/치환에서 실패한 시험을 만든 뒤 수정했다. 취소된 느린 파일은 추출한 기존 동작에서 실패, 세대 검사 후 통과했다. MIME/누락 자산도 수정 전 실패를 재현했다.
- **TypeScript, 정적 빌드, SW 캐시 생성 통과.** 로컬 의존성 링크가 읽기 전용이므로 Vite의 native config loader를 사용했다. 이것을 표준 Linux CI 실행 결과로 쓰지 않는다.
- **경량 설정 검사 통과.** 일반 E2E100개·현재 v015 공개 E2E44개 수집 확인. 앱0.2.1 이상 릴리스는 신규 감사 회귀8개를 공개 검사에 추가하도록 설정했다.
- **전체 자동 브라우저 시험은 통과하지 못했다.** 100개 모두 browserType.launch 단계에서 실패해 앱 조작에 진입하지 못했다. Chromium은 MachPortRendezvousServer `Permission denied (1100)`, WebKit은 실행 프로세스 `Abort trap:6`이다. 앱 회귀100건 실패로 원인을 단정하지도, 통과로 처리하지도 않는다. 처음의 Vite 임시 파일 쓰기 오류는 native loader로 해결했지만 브라우저 시작 제한은 남았다.
- **별도 in-app browser의 localhost 후보 직접 확인은 성공했다.** 빈 보관함에서 합성 JSON의 constructor/__proto__/toString/safe-round~1 네 ID를 병합했다. 각 기록을 눌러 첫 미입력인 2번 홀로 정상 진입했고 constructor의 첫 홀 +1/E를 확인했다. 새로고침 후 1번 홀 위치 유지, 9번 홀 선택→홈 ‘9번 홀 이어서 입력’도 확인했다. 재다운로드 JSON은 네 기록 모두 첫 홀5/4, 미래8홀null, 엔진2.1.0 그대로였다. 이 흐름의 콘솔 error는 없었다. 자동시험의 fixture 라벨(선수0/선수1) 오류도 이 과정에서 바로잡았다.
- 후보의 비동기 지연/렌더 오류 주입 E2E, 실제 운영 신규 origin44건, 오프라인·iOS 설치·실물·Linux 실행은 위 직접 확인으로 대체하지 않는다.

자동 시험 로그의 실행 경로 등 로컬 환경 정보는 작업 상태 폴더에 보존한다. 재현 가능한 회귀 파일은 저장소에 포함한다. 감사 당시 `qa/reproductions/full-review-20261128.mjs`와 JSON은 **f5618df의 수정 전 코드**용 증거이며 이번 수정 코드에서 그대로 성공하는 시험이 아니다.

## 독립 변경 검토

Spec 축은 릴리스 스키마 검사 누락과 실제 v015에 고정된 테스트를 지적했고 공통 validator/임시 fixture로 수정했다. Standards 축은 포장 시점 HEAD를 빌드 소스로 오인하는 문제를 지적했고 빌드 지문과 포장 대조로 수정했다. 후속 검토에서 순수 매치 컨시드와 전반 후핸디의 문구도 실제 엔진 분기에 맞췄다. 새 공개 회귀 파일도 workflow 경로 필터에 포함했다. 두 축 모두 기존 엔진/데이터 형식 변경을 발견하지 않았다. 검토는 실행 시험을 대신하지 않는다.

## 남은 위험과 다음 조건

1. 전체 Chromium/WebKit·Linux·advisory 검증 후 같은 소스로 만든 ZIP을 배포한다. Actions 제한의 복구 시각은 미확인이다. 비용 상향/공개 전환 없이 진행한다.
2. R02: 압축16MiB/12장 제한은 디코딩 메모리 제한이 아니다. 실물 기기/초대형 해상도/동시 작업/취소/재시작을 측정하고 지원 상한을 결정한다.
3. R04/R05: 브랜치 보호·필수 검사, 검증 ZIP의 장기 보관과 재다운로드 해시 확인은 미완료다. CI artifact 2일 보존을 장기 복구로 설명하지 않는다.
4. 신규 복구·파일 읽기 상태의 Figma 반영, 실물 iPhone/Android 설치·키보드·접근성, 필드 카드 정답 자료는 미검증이다. 제품 검증용 [체크리스트](device-photo-checklist.md)를 사용한다.
5. 운영 배포는 아직 변경하지 않았다. 실제 origin 이전은 사용자 백업/복원으로만 수행하며 완료로 대신 보고하지 않는다.

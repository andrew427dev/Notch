# 데이터 보존·규모 검증 · 2026-12-10

이 문서는 A1/A6의 실행 방법과 판정 범위를 기록한다. 브라우저 실행 성적은 `Verify preservation and scale`의 `preservation-performance` artifact 안 `qa-preservation-performance.json`을 기준으로 읽는다. 스크립트 작성이나 수집만으로 통과 처리하지 않는다.

## 실행한 보관본 검사

[무결성 결과](evidence/archive-integrity-20261210.json)는 GitHub의 실제 v018/v019 ZIP을 새로 내려받아 확인한 결과다.

| 보관본 | ZIP 크기 | ZIP 및 공개 자산 |
|---|---:|---|
| v018 · 0.2.7 | 151,681 bytes | 명세 ZIP SHA256 및 10개 공개 파일 SHA256 일치 |
| v019 · 0.2.8 | 152,140 bytes | 명세 ZIP SHA256 및 10개 공개 파일 SHA256 일치 |

운영 사이트나 사용자의 브라우저 저장소는 변경하지 않았다. 원본 ZIP은 검증 입력이며 이 검사만으로 업데이트·중단 복구가 통과한 것은 아니다.

## 자동 검증 범위

[워크플로](../../.github/workflows/preservation-performance.yml)는 소스·관련 검증 코드가 바뀐 PR과 수동 실행에서 Ubuntu 24.04를 사용한다. main push에서 같은 검사를 자동 중복 실행하지 않는다. [스크립트](../../scripts/qa-preservation-performance.mjs)는 Linux 이외의 환경에서는 브라우저를 띄우지 않고 종료한다.

| 항목 | 검사와 성공 조건 | 해석의 한계 |
|---|---|---|
| 실제 v018→v019 | 동일 localhost origin에서 해시 검증된 ZIP 파일 세트만 교체. 기존 서비스워커의 update/activate를 거침 | 모의 서비스워커 또는 새 origin에 JSON만 복원한 시험과 구별 |
| 실제 v019→현재 후보 | 별도 깨끗한 브라우저 context에서 v019부터 같은 흐름을 다시 실행. 후보의 `.notch-build.json` 소스·입력 지문·전체 dist 해시를 먼저 대조하고 고정한 파일 세트 제공 | 과거 v018→v019 결과와 JSON `upgrades`의 별도 항목으로 기록. 후보 버전·소스·캐시도 함께 기록 |
| 기록·초안 | 확정 원본·확정 정정본·진행본, 프리셋 2개 버전, 같은 열린 탭의 설정/룰 초안과 미저장 타수 보존 | 닫은 탭의 세션 초안이나 미저장 타수가 영구 복원된다는 보장은 하지 않음 |
| 오프라인·복원 | 명시적 타수 저장 후 네트워크 차단, 새 탭의 확정본 열기, 백업 다운로드, 완전히 새 context의 복원 대조 | 실물 설치·완전 종료는 마지막 A8에서 별도 확인 |
| 트랜잭션 중단 | 임시 프로필의 별도 Chromium 프로세스 그룹을 SIGKILL. 실제 `storage.write`의 current/복원 checkpoint put 직후 트랜잭션을 열어 둔 채 중단 | page.close·정상 context.close와 구별. 합성 데이터·후보 소스 모듈 대상이며 OS 전원 차단 시험은 아님 |
| 중단 후 상태 | 미완료 쓰기는 기존 current/checkpoint 쌍 그대로. 완료된 쓰기 직후 SIGKILL은 새 current/checkpoint 쌍 그대로. 복원 checkpoint는 교체 전 데이터와 일치 | 중간 셀이나 checkpoint만 남는 상태는 assertion 실패 |
| 규모 | 독립 확정본/긴 정정 계보 각각 100·1,000·10,000개. IDB 쓰기/읽기, 한 기록 변경, 검색, 가족·통계 인덱스, JSON 직렬화/검증/복원, 실제 기록/통계 화면 렌더 시간 | 단일 CI 기계의 합성 2인9홀 결과. 모바일 상한이나 모든 기록 형태의 지원 보장이 아님 |

규모 측정의 임시 조사 기준은 검색·단일 기록 쓰기 1초, 기록·통계 화면 2초다. 초과는 조사 대상으로 JSON의 `targetExceeded`에 남기며, correctness 실패와 구분한다. 한 번의 측정으로 서비스 성능 약속이나 통계적 p95를 만들지 않는다. `performance.memory`는 가능한 Chromium에서만 읽고, JS heap의 근삿값이지 전체 프로세스 메모리로 표시하지 않는다.

## 실행

Linux에서 의존성·Chromium 설치와 후보 빌드 후:

```sh
node --experimental-strip-types scripts/qa-preservation-performance.mjs
```

v018 draft는 CI의 읽기 토큰으로 접근할 수 없으므로 실제 내려받아 검증한 [고정 ZIP fixture](../../qa-fixtures/releases/README.md)를 사용한다. v019는 `gh release download`가 읽기 권한으로 실제 보관 ZIP을 받는다. 이미 내려받은 파일을 검증 입력으로 쓰려면 `NOTCH_V018_ZIP`과 `NOTCH_V019_ZIP`을 지정한다. 입력 파일 경로를 바꿔도 ZIP/내부 파일 해시 검사는 생략되지 않는다. 안전하지 않은 ZIP 경로·중복 항목을 거부하고 선택한 파일만 메모리로 읽으며 파일시스템에 압축 경로를 풀지 않는다. `NOTCH_QA_OUTPUT`으로 JSON 출력 위치를 지정할 수 있다.

실패하면 완료한 항목과 오류를 같은 JSON에 남긴다. 실패한 실행을 부분 통과만으로 최종 성공이라 표시하지 않는다. 개별 결과는 같은 소스 SHA의 후보 CI·공개 배포 검증과 함께 읽는다.

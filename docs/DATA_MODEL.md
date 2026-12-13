# Notch 데이터 계약 · 0.4.0 (v021)

[운영 버전](releases/v021-notch-040.json)은 IndexedDB 버전 1과 JSON 백업 schema 1을 유지한다. [계산 규칙](RULE_SPEC.md) · [기록·백업](../src/records.ts) · [저장 트랜잭션](../src/storage.ts)

| 모드 | 신규 라운드의 `engine` | 저장 기준 |
|---|---|---|
| [간편 정산](../src/quick-engine.ts) | `quick-1.0` | `quick`에 원화 단가와 적용 상태를 저장한다. `rules`는 `defaults()`와 일치해야 하며 선수별 핸디는 0이다. 포인트 프리셋과 컨시드를 적용할 수 없다. |
| [고급 포인트](../src/engine.ts) | `2.1.1` | `rules`에 게임·배판·한도·환산 규칙을 저장한다. `quick`은 생략하며 기존 장부는 저장된 엔진으로 계산한다. |

엔진과 `quick`의 조합이 다르거나 원본과 정정본의 단위가 다르면 저장·복원을 거부한다. **0.3.0은 같은 schema 1이라도 간편 정산이 포함된 백업을 읽을 수 없다.** [복구 기준](qa/quick-round-040.md) · [저장·복원 검증](../tests/quick-storage.test.mjs)

## 저장 구조

IndexedDB `golf-ledger`, version 1, objectStore `library`.

| 키/타입 | 실제 필드 | 의미 |
|---|---|---|
| current / Library | version:1, revision, presets:Preset[], rounds:Saved[] | 보관함 전체 객체. revision은 동시 쓰기 충돌 검사 |
| before-restore | data:Library, createdAt:ISO 날짜시간 | 마지막 복원 직전 보관본. 복원과 같은 트랜잭션에서 저장 |
| Preset | id, name, revisions:[{version,rules}], deleted, favorite? | revision은 1부터 연속. 삭제는 deleted 표시 |
| Saved | id,title,date,revision,players,holes,scores,rules,engine,quick?,events,environment?,assists?,previous?,preset?,concessions?,final? | 독립 룰 스냅샷과 엔진을 보관 |
| players[] | id,name,handicap | 좌석 순서는 배열 순서 |
| holes[] | par,si | 배열 index+1이 홀 번호 |
| scores[hole][seat] | 1–99 정수 또는 null | 0 기반. 미입력은 null, 표시상 E 기본값과 구별 |
| events[] | hole,seat,before,after,source | 0 기반 셀 변경 이력. eventId/시각/actorId 필드는 없음 |
| assists["hole-seat"] | mulligans,gimme,autoHoleOut | 스크린 보조 기록. 타수를 다시 가감하지 않음 |
| preset | id,version | 라운드가 사용한 프리셋 revision 참조 |
| previous | 직전 원본 ID | 정정·환산 복구 사본의 연결 |
| concessions[gameId][hole] | 승자 seat | 홀은 1 기반, 매치에만 효력 |
| final | engine,through,complete,entries,totals,converted,audit,stable | calculate 반환 원문. 간편 정산의 추가 필드는 아래 참조 |

각 `Entry`는 `{hole,game,from,to,points,reason}`이다. 홀은 1부터, 좌석은 0부터 센다. 지급액은 양수이고 조정은 반대 방향으로 기록한다. `points`의 단위는 간편 정산에서 정수 원, 고급 포인트에서 0.5 단위 P다. `audit`에는 hole, factor, triggers, discarded, net, carry, notes가 있다.

## 간편 정산의 추가 필드

| 필드 | 의미 |
|---|---|
| `quick.unit`, `quick.birdie`, `quick.near`, `quick.handicap` | 각각 타당 금액, 버디·니어리스트 보너스, 경기 후 핸디캡 단가. 각 0~9,999,999원 |
| `quick.applied` | 전 홀 입력 완료와 양수 핸디캡 단가가 모두 충족될 때만 true 허용 |
| `quick.nearest[hole]` | 파3의 선택 선수 ID. 홀은 0부터 세고 미선정이면 키 생략 |
| `quick.autoPar["hole-seat"]`, `quick.blocked["hole-seat"]` | 홀·좌석은 0부터 시작. 자동 E는 저장 타수가 해당 홀의 파와 같아야 한다. 자동 입력을 막은 미확인 칸은 null이어야 한다. |
| `final.before`, `final.adjustments`, `final.gross` | 좌석별 핸디캡 적용 전 순액, 예상 조정액, 실제 총타. 적용한 경우에만 조정액을 totals와 원장에 반영한다. |
| `final.nextFactor`, `final.nextReasons` | 다음 홀 배수와 사유. 마지막 홀 완료 시 1과 빈 배열 |

간편 정산의 `game`은 `stroke`, `birdie`, `near`, `after`다. 경기 후 핸디캡은 마지막 홀에 `after`로 분리한다. `converted`는 `totals`와 같고 `stable`은 빈 객체다. `audit.net`은 버디를 보정한 계산 타수다. 잠정 결과의 `gross`는 저장한 모든 실제 타수를 더하고, 순액은 첫 미완료 홀 직전까지만 반영한다.

## 고급 포인트의 Rules

`games`, `basis`, `after:{mode,start,bySeat,percent,cap,totalRate?}`, `factors`, `combine`, `maxFactor`, `tie`, `last`, `bonus:{targets?,basis,birdie,eagle,better,scale}`, `holeCap`, `roundCap`, `playerCap?`, `rate`.

Game는 `{id,type,unit,pair?,segments?,mode?}`, Factor는 `{id,targets?,trigger,basis,timing,factor,holes?}`다. 새 값의 타입과 범위는 validateRules가 검증한다. 기본은 Gross 스트로크 1P, 후핸디/배판/보너스/한도 꺼짐, max 결합과 최대 8배, 스킨스 이월/마지막 소멸, 환산 1이다. 룰 스냅샷에 별도 ruleVersion 키를 추가하지 않으며 라운드 engine이 해석 버전을 고정한다.

## 구성 재사용·결과 공유

[구성 재사용](../src/round-reuse.ts)은 모드·좌석 순서·인원·홀 수를 유지하고 같은 모드의 신규 엔진을 사용한다. 라운드와 선수 ID를 새로 발급하고 날짜는 현지 오늘로 설정한다. 타수·이력·확정본·원본 연결·보조 기록·컨시드는 초기화한다. 간편 정산은 규칙 복사를 선택하면 네 단가만 가져오고 적용 상태와 니어리스트·자동 E·미확인 표시는 초기화한다. 고급 포인트의 프리셋은 삭제되지 않은 해당 버전의 규칙이 일치할 때만 유지한다.

[결과 공유](../src/result-share-data.ts)는 확정본의 `final`을 우선한다. 텍스트와 PNG에 잠정·확정·정정 상태, 실제 총타, 개인별 순액과 상대별 장부를 원 또는 P로 표시한다. 참가자 이름·코스명·날짜는 각각 제외할 수 있다. 이름을 제외하면 참가자 번호를 쓴다. 공유는 복사·PNG 저장·기기 텍스트 공유를 지원한다. 지급 상태나 공개 링크는 생성하지 않는다.

### 0.4.3 개발 후보의 정정본 선택

[공유 대상 판별](../src/share-freshness.ts)은 같은 원본에 연결된 기록 중 후속 사본이 없는 기록을 찾는다. 한 갈래라면 이전 기록을 공유하기 전에 후속 사본을 안내한다. 두 갈래 이상이면 각 갈래 끝의 확정본 또는 잠정본을 나란히 비교한다. 열어 둔 원본이나 중간 정정본도 직접 선택할 수 있다. 비교 번호는 ID 순서로 붙이며 작성 시각이나 우선순위를 나타내지 않는다. 정산 대기와 0원·0 P를 구분하고 이름을 숨기면 비교에도 참가자 번호를 쓴다.

[공유 화면](../src/result-share.tsx)은 선택한 기록으로 미리보기와 PNG 파일명을 만든다. 선택만으로 공유하거나 저장하지 않는다. [저장 내용 확인](../src/use-share-freshness.ts)은 선택 시점, 복사·기기 공유·PNG 생성 및 저장 직전, 이미지 생성 직후에 IndexedDB를 다시 읽는다. ID와 revision이 같아도 비교한 내용이 바뀌거나 조회에 실패하면 공유를 막고 선택과 준비된 이미지를 지운다. 공유 화면을 닫으면 갈래 선택은 사라지며 장부·통계·백업에는 남지 않는다.

## 백업·버전·충돌

백업은 `{format:"golf-ledger",schemaVersion:1,data:{version:1,revision,presets,rounds}}`, 프리셋 공유는 `{format:"golf-ledger-preset",schemaVersion:1,name,rules}`다. 원본 사진·미완성 초안은 백업에 포함하지 않는다.

새 ID는 UUID를 생성하지만 가져온 기록 ID는 `[A-Za-z0-9._~-]{1,200}`의 기존 허용 범위를 유지한다. constructor 등 기존에 허용된 라운드 ID를 이름 변경하거나 강제 거부하지 않는다. 위치 딕셔너리는 own property와 유효 정수만 읽는다. 룰 ID 검증은 별도의 엔진 안전 규칙이다.

검증은 형식·버전·참조·날짜·타수·이력·엔진과 확정 결과 일치를 확인한다. 저장된 확정 결과가 있어도 알 수 없는 엔진의 기록은 가져올 수 없다. 병합은 같은 ID/내용이면 건너뛰고 다르면 `~1` 등 충돌 사본을 만든다. 프리셋/원본 참조도 새 ID로 연결하며 순환 정정 참조를 거부한다. 미리보기만으로 저장하지 않는다.

고급 포인트 라운드 시작 트랜잭션은 초안의 프리셋 ID·버전과 해당 버전의 룰이 현재 보관함과 일치하는지 검사한다. 백업 교체로 출처가 사라졌거나 같은 ID·버전에 다른 룰이 있으면 라운드 자체의 룰 스냅샷을 보존하고 선택 필드인 `preset`만 해제한다. 가져오기 미리보기에는 해제할 연결 수가 표시된다. 확정 장부·타수·엔진은 그대로 검증한다. 형식이 잘못된 참조는 복원 오류로 처리한다.

앱은 들여쓰기를 포함한 schema 1 JSON을 내보낸다. 가져올 때 20,000,000바이트를 넘는 파일은 Blob.stream·UTF-8 디코더로 라운드와 프리셋을 하나씩 읽고 동일한 검증기를 거친다. 원본 전체 문자열을 동시에 보관하지 않아도 된다. 내보내기 직렬화, 파싱된 보관함, 단일 라운드, 병합·복구 보관본에는 기기 메모리가 필요하다. 브라우저가 스트림을 지원하지 않으면 파일 텍스트로 읽는다. 전체 바이트 기준만으로 모든 휴대전화에서 복원 가능하다고 보장하지 않는다.

백업의 라운드는 명시적 엔진 버전이 있어야 한다. 확정 장부의 객체 속성 순서는 비교하지 않고, 배열 순서·금액·엔진·홀별 결과는 모두 비교한다. 중복 라운드 ID는 최초 기록을 보존하고 뒤의 각 기록에 사용하지 않은 ID를 배정한다. 동일 ID를 가리키는 정정 사본이 있으면 연결을 추측하지 않고 중지한다. 파일 복원은 미리보기에 복구 개수를 표시하고, 현재 보관함의 중복은 백업 화면에서 별도 확인 후 복구한다.

기존 내용과 동일한 병합·전체 교체는 적용 버튼을 비활성화한다. 쓰기 직전 실제 데이터가 같아졌어도 기존 보관본·revision·마지막 복원 시각을 유지한다.

write는 예상 Library revision을 트랜잭션 안에서 비교한 뒤 mutate하고 revision을 증가시킨다. 충돌·용량 실패 시 커밋하지 않는다. 복원 직전 보관본과 교체는 모두 성공하거나 모두 취소한다. URL origin이 다르면 저장소가 별개이며 실제 사용자가 기존 주소에서 백업하고 새 주소에서 복원해야 한다.

[저장 검증](../src/round-write.ts)은 새 라운드와 revision이 바뀐 라운드를 트랜잭션 안에서 재계산한다. 과거 미확정 포인트 기록이 환산 범위만 초과하면 환산율 0으로 재검증해 원본을 보존한다. [환산 복구 사본](../src/range-recovery.ts)에서만 환산율을 0으로 설정하고 프리셋 연결을 해제한다. 확정본에는 이 예외를 적용하지 않는다.

정정은 확정본을 복제한 뒤 새 ID를 부여하고 `previous`에 직전 ID를 남긴다. `final`을 제거하고 revision은 0부터 시작한다. [통계](../src/statistics.ts)는 원본을 먼저, 이어서 정정본을 확인하고 같은 계열에서 마지막으로 확인한 확정본 한 건만 집계한다. 서로 다른 갈래는 기기 보관 순서를 따르므로 같은 정정본들을 다른 순서로 병합하면 통계 반영본이 달라질 수 있다.

## 백업 활동과 내용 지문

`backup-state.ts`는 `{version,rounds,presets}`의 객체 키를 정렬한 JSON에 SHA-256을 적용한다. 배열 순서와 라운드 내부 revision은 유지하지만 최상위 Library revision은 제외한다. 내용이 같은 복원으로 Library revision만 달라져도 변경 백업으로 오인하지 않는다. 원본 사진·세션 초안·복원 직전 보관본·활동 표시는 지문 대상이 아니다.

선택적 localStorage `notch:backup-activity`는 ISO 문자열 `exportRequested`, `restored`와 소문자64자리 hex `exportFingerprint`를 보관한다. 지문은 내보내기 요청 시 실제 읽은 Library 기준이며 요청 시각이 있어야 유효하다. 비교 시 저장소를 다시 읽어 다른 탭의 변경을 포함한다. 지문 미확보·해싱 실패 시 비교 불가로 표시하고 잘못된 활동 값·localStorage 접근 거부는 백업/복원을 막지 않는다. 다운로드 요청을 실제 파일 저장 성공으로 기록하지 않으며 이 정보는 schema1 백업에 포함하지 않는다.

## 세션 데이터와 사진

설정·룰 초안, 현재 홀, 기록 필터는 sessionStorage의 `notch-*` 키를 사용한다. [간편 설정](../src/quick-start.tsx)은 `notch-quick-start-v1`, [홀 입력](../src/quick-live.tsx)은 `notch-quick-hole:<라운드 ID>:<홀 인덱스>`를 쓴다. 홀 초안은 기준 라운드와 홀 정보가 일치해야 복원한다. 직전 홀 저장 취소는 저장 직후와 내용이 같은 미확정본에서만 가능하다.

사진·교정 후보는 메모리에 둔다. OCR 후보를 선택한 경우 점수 변경 이력의 `source`에 사진 파일의 SHA-256을 남긴다. 원본은 서버로 전송하지 않는다. 파일 선택 세대와 mounted 상태를 확인해 오래된 비동기 결과·화면 이탈 후 상태 변경을 버린다. 취소는 저장된 점수를 되돌리거나 삭제하지 않는다.

[초안 복원](../src/drafts.ts)은 기존 NaN 표식을 숫자 필드에서만 변환한다. 이름·ID·검색 문자열은 그대로 읽고 기존 sessionStorage 초안의 숫자 입력도 복원한다.

사진은 파일당 16MiB·24MP·가로/세로 10,000px 이하, 기존 선택을 포함한 합계 48MiB·48MP·12장까지다. 헤더를 확인하고 SHA-256 중복을 제거한 뒤 디코딩하며 준비 15초·한 장 OCR 30초 제한과 취소 뒤 늦은 응답 폐기를 적용한다. 판독은 최대 2,200px 축소 이미지에서 수행한다. 숫자 한도는 자원 방어선이며 실제 기기 메모리 보장은 아니다. [자원 계약](../src/photo-limits.ts) · [사진 측정과 한계](qa/photo-followup-20261210.md)

## 버전 이력

- [0.3.0 (v020)](releases/v020-notch-030.json)은 포인트 2.1.1을 사용했다. [당시 운영 검증](qa/release-0.3.0.md)
- [0.2.8](qa/data-preservation-20261203.md)에서 내보내기 직전 저장소 조회, 현지 날짜 파일명, 고급 점수 초안의 코스·핸디 변경 충돌 처리를 보완했다.
- [0.2.2 개발 후보](qa/ux-improvements-20261129.md)는 포인트 2.1.0과 schema 1을 유지했다. 당시 운영 버전은 0.2.0이었다.
- 2026-11-28 수정 전 문서는 저장소 이력 `f5618df`에 남아 있다.

방·팀·동기화 대기열·서버 권한은 schema 1에 포함되지 않는다.

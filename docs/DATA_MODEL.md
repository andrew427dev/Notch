# Notch 데이터 계약 · schema 1

운영 앱 0.3.0/v020의 저장 모델은 IndexedDB 버전 1과 schema 1 JSON을 사용한다. 새 라운드는 엔진 2.1.1로 만들고 기존 라운드는 저장된 엔진으로 계산한다. [계산 엔진](../src/engine.ts) · [기록·백업](../src/records.ts) · [저장 트랜잭션](../src/storage.ts)

## 저장 구조

IndexedDB `golf-ledger`, version 1, objectStore `library`.

| 키/타입 | 실제 필드 | 의미 |
|---|---|---|
| current / Library | version:1, revision, presets:Preset[], rounds:Saved[] | 보관함 전체 객체. revision은 동시 쓰기 충돌 검사 |
| before-restore | data:Library, createdAt:ISO 날짜시간 | 마지막 복원 직전 보관본. 복원과 같은 트랜잭션에서 저장 |
| Preset | id, name, revisions:[{version,rules}], deleted, favorite? | revision은 1부터 연속. 삭제는 deleted 표시 |
| Saved | id,title,date,revision,players,holes,scores,rules,engine,events,environment?,assists?,previous?,preset?,concessions?,final? | 독립 룰 스냅샷과 엔진을 보관 |
| players[] | id,name,handicap | 좌석 순서는 배열 순서 |
| holes[] | par,si | 배열 index+1이 홀 번호 |
| scores[hole][seat] | 1–99 정수 또는 null | 0 기반. 미입력은 null, 표시상 E 기본값과 구별 |
| events[] | hole,seat,before,after,source | 0 기반 셀 변경 이력. 현재 eventId/시각/actorId 필드는 없음 |
| assists["hole-seat"] | mulligans,gimme,autoHoleOut | 스크린 보조 기록. 타수를 다시 가감하지 않음 |
| preset | id,version | 라운드가 사용한 프리셋 revision 참조 |
| previous | 원본 라운드 ID | 확정본 정정 사본의 연결 |
| concessions[gameId][hole] | 승자 seat | 홀은 1 기반, 매치에만 효력 |
| final | engine,through,complete,entries,totals,converted,audit,stable | calculate 반환 리포트 원문 |

Entry는 `{hole,game,from,to,points,reason}`이다. 지급 양수 항목만 생성하며 조정은 반대 방향이다. entryId, operands, reasonCode는 현재 저장 필드가 아니다. audit에는 hole,factor,triggers,discarded,net,carry,notes가 있다. 숫자는 타수/설정 정수, 포인트·환산값은 안전한 0.5 단위이며 [RULE_SPEC](RULE_SPEC.md)의 범위를 따른다.

## Rules 실제 키

`games`, `basis`, `after:{mode,start,bySeat,percent,cap,totalRate?}`, `factors`, `combine`, `maxFactor`, `tie`, `last`, `bonus:{targets?,basis,birdie,eagle,better,scale}`, `holeCap`, `roundCap`, `playerCap?`, `rate`.

Game는 `{id,type,unit,pair?,segments?,mode?}`, Factor는 `{id,targets?,trigger,basis,timing,factor,holes?}`다. 새 값의 타입과 범위는 validateRules가 검증한다. 기본은 Gross 스트로크 1P, 후핸디/배판/보너스/한도 꺼짐, max 결합과 최대 8배, 스킨스 이월/마지막 소멸, 환산 1이다. 룰 스냅샷에 별도 ruleVersion 키를 추가하지 않으며 라운드 engine이 해석 버전을 고정한다.

## 구성 재사용·결과 공유

`round-reuse.ts`는 원본과 별개의 설정 초안을 만든다. 인원·좌석 순서·홀 수는 유지하고 라운드/선수 ID는 새 UUID, date는 현지 오늘, engine은 현행2.1.1, revision은0, scores는 전부 null, events는 빈 배열로 초기화한다. 코스를 제외하면 제목은 빈 값·환경은 field·파는4·난도는 홀 순서가 되고, 선수를 제외하면 기본 이름·핸디0을 쓴다. 핸디 복사는 선수 복사를 선택했을 때만 적용한다. 룰을 제외하면 defaults를 사용한다. `final`, `previous`, `assists`, `concessions`는 복사하지 않는다. `preset`은 삭제되지 않은 정확한 id/version의 룰이 복사본과 일치할 때만 유지한다.

결과 공유는 새 저장 모델이나 지급 상태를 만들지 않는다. `result-share-data.ts`는 확정 라운드의 `final`을 우선하고 그 외에는 전달받은 계산 report를 읽는다. 텍스트/PNG는 잠정·확정·정정판·반영 홀·선수별 합과 상대별 포인트를 표시한다. 이름 제외는 참가자 번호로 대체할 뿐 코스/날짜를 삭제하지 않는다. PNG와 미리보기는 세션 UI 상태이며 백업에는 포함되지 않는다. 사용자 요청으로 복사·다운로드·OS 텍스트 공유를 수행하며 공개 링크/서버 업로드는 없다.

## 백업·버전·충돌

백업은 `{format:"golf-ledger",schemaVersion:1,data:{version:1,revision,presets,rounds}}`, 프리셋 공유는 `{format:"golf-ledger-preset",schemaVersion:1,name,rules}`다. 원본 사진·미완성 초안은 백업에 포함하지 않는다.

새 ID는 UUID를 생성하지만 가져온 기록 ID는 `[A-Za-z0-9._~-]{1,200}`의 기존 허용 범위를 유지한다. constructor 등 기존에 허용된 라운드 ID를 이름 변경하거나 강제 거부하지 않는다. 위치 딕셔너리는 own property와 유효 정수만 읽는다. 룰 ID 검증은 별도의 엔진 안전 규칙이다.

검증은 형식·버전·참조·날짜·타수·이력·엔진과 확정 결과 일치를 확인한다. 알 수 없는 엔진을 frozen 결과만으로 우회 수입하지 않는다. 병합은 같은 ID/내용이면 건너뛰고 다르면 `~1` 등 충돌 사본을 만든다. 프리셋/원본 참조도 새 ID로 연결하며 순환 정정 참조를 거부한다. 미리보기만으로 저장하지 않는다.

라운드 시작 트랜잭션은 초안의 프리셋 ID·버전과 해당 버전의 룰이 현재 보관함과 일치하는지 검사한다. 백업 교체로 출처가 사라졌거나 같은 ID·버전에 다른 룰이 있으면 라운드 자체의 룰 스냅샷을 보존하고 선택 필드인 `preset`만 해제한다. 가져오기 미리보기에는 해제할 연결 수가 표시된다. 확정 장부·타수·엔진은 그대로 검증한다. 형식이 잘못된 참조는 복원 오류로 처리한다.

앱은 들여쓰기를 포함한 schema 1 JSON을 내보낸다. 가져올 때 20,000,000바이트를 넘는 파일은 Blob.stream·UTF-8 디코더로 라운드와 프리셋을 하나씩 읽고 동일한 검증기를 거친다. 원본 전체 문자열을 동시에 보관하지 않아도 된다. 내보내기 직렬화, 파싱된 보관함, 단일 라운드, 병합·복구 보관본에는 기기 메모리가 필요하다. 브라우저가 스트림을 지원하지 않으면 파일 텍스트로 읽는다. 전체 바이트 기준만으로 모든 휴대전화에서 복원 가능하다고 보장하지 않는다.

백업의 라운드는 명시적 엔진 버전이 있어야 한다. 확정 장부의 객체 속성 순서는 비교하지 않고, 배열 순서·금액·엔진·홀별 결과는 모두 비교한다. 중복 라운드 ID는 최초 기록을 보존하고 뒤의 각 기록에 사용하지 않은 ID를 배정한다. 동일 ID를 가리키는 정정 사본이 있으면 연결을 추측하지 않고 중지한다. 파일 복원은 미리보기에 복구 개수를 표시하고, 현재 보관함의 중복은 백업 화면에서 별도 확인 후 복구한다.

기존 내용과 동일한 병합·전체 교체는 적용 버튼을 비활성화한다. 쓰기 직전 실제 데이터가 같아졌어도 기존 보관본·revision·마지막 복원 시각을 유지한다.

write는 예상 Library revision을 트랜잭션 안에서 비교한 뒤 mutate하고 revision을 증가시킨다. 충돌·용량 실패 시 커밋하지 않는다. 복원 직전 보관본과 교체는 모두 성공하거나 모두 취소한다. URL origin이 다르면 저장소가 별개이며 실제 사용자가 기존 주소에서 백업하고 새 주소에서 복원해야 한다.

현재도 0.2.8에서 도입한 백업 동작을 유지해 내보내기 시점에 최신 저장소를 조회하고 현지 날짜로 파일명을 만든다. 저장 전 점수는 코스·핸디 문맥이 변경될 때도 입력 당시 문맥과 함께 보존하고 충돌 선택을 거친다. [수정·검증](qa/data-preservation-20261203.md)

## 백업 활동과 내용 지문

`backup-state.ts`는 `{version,rounds,presets}`의 객체 키를 정렬한 JSON에 SHA-256을 적용한다. 배열 순서와 라운드 내부 revision은 유지하지만 최상위 Library revision은 제외한다. 내용이 같은 복원으로 Library revision만 달라져도 변경 백업으로 오인하지 않는다. 원본 사진·세션 초안·복원 직전 보관본·활동 표시는 지문 대상이 아니다.

선택적 localStorage `notch:backup-activity`는 ISO 문자열 `exportRequested`, `restored`와 소문자64자리 hex `exportFingerprint`를 보관한다. 지문은 내보내기 요청 시 실제 읽은 Library 기준이며 요청 시각이 있어야 유효하다. 현재 비교도 저장소를 다시 읽어 다른 탭의 변경을 포함한다. 지문 미확보·해싱 실패 시 비교 불가로 표시하고 잘못된 활동 값·localStorage 접근 거부는 백업/복원을 막지 않는다. 다운로드 요청을 실제 파일 저장 성공으로 기록하지 않으며 이 정보는 schema1 백업에 포함하지 않는다.

## 세션 데이터와 사진

준비/룰 초안, 현재 홀, 기록 필터는 sessionStorage의 `notch-*` 키를 사용한다. 사진·교정 후보는 메모리이며 확정 점수의 이벤트 source에 OCR 파일 SHA-256을 남긴다. 원본은 서버로 전송하지 않는다. 파일 선택 세대와 mounted 상태를 확인해 오래된 비동기 결과·화면 이탈 후 상태 변경을 버린다. 취소는 저장된 점수를 되돌리거나 삭제하지 않는다.

0.2.8에서 보완한 현재 초안 복원은 기존 NaN 표식을 숫자 필드에서만 변환한다. 이름·ID·검색 문자열은 그대로 읽고 기존 sessionStorage 초안의 숫자 입력도 복원한다. [초안 구현](../src/drafts.ts) · [당시 수정·검증](qa/data-preservation-20261203.md)

사진은 파일당16MiB·24MP·가로/세로10,000px 이하, 기존 선택을 포함한 합계48MiB·48MP·12장까지다. 헤더를 확인하고 SHA-256 중복을 제거한 뒤 디코딩하며 준비15초·한 장 OCR30초 제한과 취소 뒤 늦은 응답 폐기를 적용한다. 판독은 최대2200px 축소 이미지에서 수행한다. 숫자 한도는 자원 방어선이며 실제 기기 메모리 보장은 아니다. [자원 계약](../src/photo-limits.ts) · [사진 측정과 한계](qa/photo-followup-20261210.md)

현재 운영·검증 결과는 [v020 명세](releases/v020-notch-030.json)와 [운영 QA](qa/release-0.3.0.md)를 따른다. 스키마/공유/초안 계약의 존재만으로 실물·실사진 또는 최종 공개 회귀 완료를 뜻하지 않는다.

## 후속 설계

방·팀·동기화 outbox·역할·서버 권한은 현행 스키마에 없다. 구현 전에 stable player ID, 코스/홀 매핑, 중복 이벤트와 양쪽 충돌 보존, 형식 이관을 별도로 설계·검증한다. 현재 자료의 이름만 정리하기 위해 DB를 이관하지 않는다.

[2026-11-28 수정 전 문서 이력](https://github.com/andrew427dev/Notch/blob/f5618dfed809925acbf802b4775af17df6cabcd9/docs/DATA_MODEL.md)은 보존하며, 현재 계약과 구분한다.

## 2026-11-29 UI/UX 0.2.2 개발 후보

[24항목 구현·Figma 대응·직접 검증·미실행 범위](qa/ux-improvements-20261129.md)에 당시 후보의 변경을 기록했다. 당시 운영은 앱0.2.0이었다. 계산 엔진2.1.0·IndexedDB golf-ledger·기존 백업 schema1·확정 장부는 유지한다. 자동 E2E112개 수집은 통과가 아니며 실제 기기·운영 주소 회귀를 대신하지 않는다.
당시 추가한 내보내기 요청/복원 완료 시각의 현재 계약은 위 ‘백업 활동과 내용 지문’ 절을 따른다. 라운드 DB와 백업 형식은 그대로 유지한다.

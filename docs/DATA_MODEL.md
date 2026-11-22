# 데이터 계약 v1

저장소는 IndexedDB. ID는 UUID, 날짜는 ISO8601, 포인트·타수는 안전한 정수. JSON의 schemaVersion은 백업 포맷, ruleVersion은 룰 해석, engineVersion은 계산기 릴리스를 식별한다.

## 논리 설계와 후속 확장

아래 엔티티와 백업 구상은 설계안이다. 현재 IndexedDB는 `library` 스토어의 `current` 키에 중첩 객체 하나를 저장한다. 운영 백업에는 원본 사진을 포함하지 않는다.

|스토어/키|필수 필드와 불변식|
|---|---|
|presets/id|name, headRevision, deletedAt?. 삭제는 현재 라이브러리에서 숨김.|
|presetRevisions/[id,revision]|parentRevision?, createdAt, rules, ruleVersion. 삽입 전용. 저장 시 headRevision 비교. 복제는 새 ID와 첫 버전, 공유 JSON은 규칙과 이름만.|
|rounds/id|revision, previousRoundId?, date, courseName, orderedPlayers[{id,name,handicap}], holes[{n,par,strokeIndex}], status(draft/live/final), presetRef?, rulesSnapshot, engineVersion. 스냅샷은 값 복사.|
|scores/[roundId,playerId,hole]|gross 또는 null, confirmation, source(manual/ocr/agreed), provenanceIds[], reason?, revision, updatedAt. 키마다 최신 값 1개.|
|candidates/id|roundId, sourceFileHash, pageIndex, bbox, rawText, confidence, playerId?, hole?, value?, flags[]. 사진 교정 세션 안에서 보관.|
|photos/hash|blob, orientation, width, height. 원본 저장은 선택 사항. 교정 후 세션 원본 기본 해제.|
|events/eventId|roundId, cellKey, baseRevision, newValue, actorId, kind, createdAt. 입력 취소는 이전 값을 담은 새 이벤트.|
|reports/[roundId,revision]|inputsDigest, rulesDigest, engineVersion, verifiedThrough, ledger[], carry[], totals[], closingStatus, frozenAt?. 확정본은 읽기 전용.|
|ledger[]/entryId|gameId, hole, payer, receiver, positivePoints, reasonCode, ruleId, operands, formula, relatedEntries[]. 동일 입력이면 동일 순서·ID.|
|outbox/eventId|roundId, baseRevision, payload, retryAfter?, state. 서버 확인 후 제거. 충돌 시 두 값을 사용자가 선택.|
 
RuleSet = {games:[{id,type,participants,unit,segmentUnits?,nassauMode?}], handicap:{basis,afterMode,startHole,byPlayer,ratio,cap}, multipliers:[{id,condition,basis,timing,factor}], combine,maxFactor,skinsTie,skinsFinal,bonus:{basis,birdie,eagle,better,applyFactor}, caps:{pairHole,pairRound},displayRate}. 비율은 정수 퍼센트. 기본값은 스트로크 단위 1, gross, 배판·보너스·한도 꺼짐, max, 이월/마지막 소멸, 환산 1. 스키마 검증은 범위를 벗어난 수, 중복 ID, 끊긴 참조, 알 수 없는 연산, 안전정수 오버플로를 거부한다.

백업 봉투 {format:"golf-ledger",schemaVersion,exportedAt,presets,presetRevisions,rounds,scores,events,reports}를 검증 후 staging에 읽는다. 선택 사진은 별도 선택 내보내기. 같은 ID·내용이면 건너뛰고 내용이 다르면 양쪽 보존용 새 ID 매핑을 미리 보여준다. 매핑은 외래키까지 한 트랜잭션으로 반영한다. 미래 버전은 현재 데이터 보존 후 종료. 확정 결과는 과거 엔진이 없어도 frozen 장부로 열 수 있다.

## v1 배포 데이터 예시
실제 백업 봉투는 `{format:"golf-ledger",schemaVersion:1,data:{version:1,revision,presets,rounds}}`다. `presets[].revisions[].rules`와 `rounds[].rules`는 독립 값이다. `rounds[].scores[holeIndex][seatIndex]`는 0 기반이며 빈 셀은 null이다. `rounds[].final`에 고정 리포트와 엔진 버전을 보관한다. 즐겨찾기는 선택적 `favorite` 플래그로 이전 백업에도 호환된다. `events[].source`가 ocr:로 시작하면 확인한 사진의 SHA-256 해시를 함께 보관한다. 가상의 선수명이나 예제 라운드는 첫 방문 데이터에 넣지 않는다.

## 2차 데이터 계약과 이관
배포 모델에는 environment(field/screen)와 선수별 홀 이벤트가 있다. 선택적 방·팀 식별자와 아래 취합 흐름은 후속 설계다. 기존 라운드에 환경 정보가 없으면 ‘기존 기록·환경 미기록’으로 표시한다. 안정된 선수 id와 홀 번호를 병합 키로 사용하고 방 내부 좌석과 이름은 식별자로 사용하지 않는다. 같은 방은 한 카드, 여러 방은 동일 코스·티·파·홀 매핑·프리셋 버전을 확인한 후 수합한다. 방 간 동일 셀 충돌은 원본과 후보를 보존하고 사람의 선택 후 단일 원자적 저장으로 반영한다. 8인은 최대 28쌍. 팀 장부는 멤버 연결을 둔 별도 경기 단위로 모델링하고 개인 포인트에 자동 합산하지 않는다.
OCR 후보는 원본 표기·선수/홀 매핑·총타 후보·사진 출처·승인 여부를 구분한다. 멀리건 수·기브미·자동 홀아웃은 보조 메타데이터다. 기존 v1 JSON은 백업 후 읽고, 확정 장부 원문은 보존한다. 향후 엔진 버전은 명시적 디스패치를 사용하며 모르는 버전은 편집·재계산 전에 차단한다.

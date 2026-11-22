# 2차 감사 및 릴리스 기록 · 2026-11-22
기준 main ee833761a7fa3c5307459a56ddddd95c180bb82b. 대상은 같은 저장소·Figma·Pages origin이다.

|대상|확인 방법 및 결과|차이·작업|
|---|---|---|
|엔진|src/engine.ts. 2–4명, 9/18홀, 5게임. 스킨 이월·매치 컨시드·배수·고정 및 전후반 보정·선수쌍 한도 제공|공동 최저와 세 명 동타는 다르다. 배수를 스트로크·스킨에만 곱하고 나소·매치에는 곱하지 않는다. 개인 전체 한도 없음|
|저장|src/records.ts, storage.ts. IndexedDB, 수정 이력, 충돌 사본, 프리셋 버전, 확정 장부|다른 엔진 버전 복원 시 현 버전과 같은 수준의 장부 대조가 생략됨. 버전 호환성 시험 필요|
|앱|app.tsx, builder.tsx, fields.tsx, style.css. 홈·생성·라이브·결과·관리·통계·복원 제공|환경 및 방 식별자 없음. 결과 강조는 순위와 무관하게 첫 선수. 프리셋별 설명 및 테마 부족|
|OCR|photo.tsx, vision.ts, ocr.worker.ts. 로컬 숫자 템플릿, 셀 교정 및 다중 사진 비교|상대타 문자·부호와 폴라리티, 저대비 표·손글씨·제조사별 디지털 양식의 실물 성능 미검증|
|디자인|Figma 원본 페이지 직접 조회. 모바일 32·데스크톱 32개, 단일 컴포넌트 9개, 최상위 variant set 0개|기존 원형을 보존하고 별도 2차 페이지에 테마·상태·상호작용 추가|
|배포|Pages 홈을 새 인앱 브라우저에서 직접 열어 홈 및 버튼 확인. 5094f32와 감사 기준 main의 GitHub compare에서 차이는 문서·E2E·iOS CI뿐|production 앱 소스는 동일. 이번 감사에서 온라인 자산별 바이트 검증은 별도 항목|
|검증|기존 CI 45001856659 성공. iOS CI 45001763485 실패. 13행 Safari More 버튼에 AXScrollToVisible 실패|설치 불가능 판정 근거가 아님. 설치·독립 실행·실물 오프라인은 각각 별도 판정|
|비용|기존 Direct Upload + 정적 자산. 서버·모델 API 호출 없이 동작. 무료 빌드 월 500·동시 1회|동기화 서비스 개통과 유료 업그레이드는 이번 감사 범위 밖|

## 멤버 앱 직접 비교
로그인한 Chrome에서 비공개 저장소 main 7cefe36과 배포 PWA를 열었다. GitHub 연결 API는 같은 저장소에 404를 반환했다. PWA에서 2–6명, 포인트 단가, 최종 후핸디, 파3 니어, 코스/홀별 파 미리보기 및 다섯 하단 탭을 확인했다. 저장소 index.html에서 파3 더블 이상·파4/5 트리플 이상, 전원 동타 다음 홀 배판, 중첩 ×2 또는 ×4, 최종 타차에 대한 역방향 쌍별 포인트를 확인했다. 소스와 UI는 열람만 했다. 이 앱의 기기 간 동기화·OCR·보존 정확도 및 테스트 성공 여부는 검증하지 않았다.

도입할 아이디어는 시작 단계에서 자주 쓰는 옵션을 먼저 보여주는 구성, 코스 파 미리보기, 서로 다른 후핸디 공식에 방향을 포함한 예시를 붙이는 방식이다. 한 파일에 UI·계산·저장을 모으는 구조는 독립 엔진과 버전별 재현을 요구하는 Golf Ledger에 부적합하다. 니어·지우개는 추가 룰 후보이며 기존 프리셋에 암묵적으로 적용하지 않는다.

## 근거
- https://github.com/andrew427dev/golf-ledger/compare/5094f32...ee83376
- https://github.com/andrew427dev/golf-ledger/actions/runs/45001763485
- https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22
- https://golf-ledger-498.pages.dev/
- https://github.com/csb47679154-crypto/Golf_Betting/blob/7cefe363913582a612b728350e994bb4b9c53295/index.html
- https://golf-betting.csb47679154.workers.dev/
- https://developers.cloudflare.com/pages/platform/limits/

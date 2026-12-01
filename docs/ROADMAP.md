# Notch 개발 로드맵 · 2026-12-01

운영본·후보·검증 결과는 [PROJECT_STATUS](PROJECT_STATUS.md), 규칙은 [RULE_SPEC](RULE_SPEC.md)를 따른다. 날짜 도래를 기다리는 대신 가능한 다음 작업을 진행한다.

| 우선 | 작업 | 현재 상태 | 완료 조건 |
|---|---|---|---|
| P1 | 0.2.5 백업·동시 편집·롤백 | [기존 결함 재현](https://github.com/andrew427dev/Notch/blob/88b41e4b017ae90603456dbdef8277d1656b3d71/docs/qa/development-readiness-20261201.md) | 영향받은 JSON 왕복, 서로 다른 탭의 초안 보존 및 구버전에서 원문 내보내기 |
| P1 | 복원 ID·근거 표시·파일 취소 수정 | 0.2.4에서 손상 기록 복구·두 탭 충돌·역순 정정 이력까지 수정 | Chromium/WebKit의 입력→저장→재열기→복원/취소 회귀 통과 |
| P1 | HTTP·CI 검증의 누락 방지 | MIME·참조·공통 릴리스·경량 검사 구현 | 실제 Linux 실행 및 후보 배포 시 자산 재대조 |
| P1 | 소스·산출물·릴리스 일치 | 빌드 provenance·ZIP manifest 구현 | 검증 소스의 정확한 ZIP 업로드, 공개 해시/헤더/오프라인 대조 |
| P1 | 새 주소 검증 | v015 자산 10개·헤더 4개·오프라인 2엔진 통과. 수정 후 공개 회귀는 [수정 후 검증 기록](https://github.com/andrew427dev/Notch/blob/audit/full-review-20261201/docs/qa/verification-after-fixes-20261201.md) | 신규 origin 전체 기능·오프라인·설치 증거 |
| P1 | 실물 모바일 품질 | 기기별 체크리스트 준비 | iPhone/Android 입력·키보드·설치·오프라인·복원·접근성 결과 |
| P1 | OCR 신뢰성과 메모리 | 개인 카드 배경·일반 표 분리. 양식별 실제 표본 및 저메모리 측정 필요 | 종류별 정답 비교·오인식/누락·교정·취소·자원 한계 측정 |
| P2 | 브랜치 보호·보관 정책 | v015 ZIP 원격 보관·재다운로드 검증 완료. PR 검사와 저장소 보호 적용은 [수정 후 검증 기록](https://github.com/andrew427dev/Notch/blob/audit/full-review-20261201/docs/qa/verification-after-fixes-20261201.md) | 필수 검사·비용 조건 확인, 검증 ZIP 장기 보존과 재다운로드 해시 확인 |
| P2 | 디자인 전체 상태 정합 | 확정 C안·화면·상태 36개. 복구와 입력 충돌 화면 추가 | 빈/오류/로딩 포함 화면별 증거와 불일치 수정 |
| 후속 | 팀·여러 방·동기화 | 설계만 존재 | 별도 모델·충돌/권한 정답 시험, 비용 0원·서버 장애 시 로컬 지속 |

새 라운드의 기본 E와 과거 기록의 계산 버전·스냅샷은 모든 단계의 보존 조건이다. 실물 카드와 기기처럼 사람이 제공해야 하는 근거만 별도로 요청한다. 자동검증 제한을 이유로 검증되지 않은 후보를 완료·배포로 처리하지 않는다.

[초기 0–6단계 및 2026-11-22 실행 이력](https://github.com/andrew427dev/Notch/blob/f5618dfed809925acbf802b4775af17df6cabcd9/docs/ROADMAP.md)은 과거 기록으로 보존한다. 초기 Firebase/Modern Golf 등의 계획을 현행 제품 의존성·확정 디자인으로 해석하지 않는다.

## 2026-11-29 UI/UX 0.2.2 개발 후보

[24항목 구현·Figma 대응·직접 검증·미실행 범위](qa/ux-improvements-20261129.md)에 당시 후보의 변경을 기록했다. 당시 운영은 앱0.2.0이었다. 계산 엔진2.1.0·IndexedDB golf-ledger·기존 백업 schema1·확정 장부는 유지한다. 자동 E2E112개 수집은 통과가 아니며 실제 기기·운영 주소 회귀를 대신하지 않는다.

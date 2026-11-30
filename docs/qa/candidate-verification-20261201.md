# Notch 0.2.3 후보 재검증 · 2026-12-01 KST

검증 소스는 [87374f7](https://github.com/andrew427dev/Notch/commit/87374f760978f5c6dba81f9b4d02afbe90448948)이다. PR #3에 올라간 소스와 로컬 HEAD·Git 트리가 일치한다. 깨끗한 작업 트리에서 재빌드한 manifest에 앱 0.2.3, 엔진 2.1.1, `sourceStatus=committed`가 기록됐다. 주 스크립트는 `index-R7NOyGST.js`, 서비스워커 캐시는 `golf-ledger-fb78d90c39ff501c`다. 운영 릴리스는 여전히 v015다. [수정 상세](https://github.com/andrew427dev/Notch/blob/87374f760978f5c6dba81f9b4d02afbe90448948/docs/qa/reliability-fixes-20261201.md)

| 검증 | 직접 관찰한 결과 |
|---|---|
| 최종 커밋 · Chrome | 별도 origin의 빈 보관함에서 2인·9홀 라운드 생성. 파 4에서 핸디캡 9인 선수는 기본 Gross 4 / Net 3, 핸디캡 0인 선수는 Gross 4 / Net 4. 첫 선수에게 Net 4 입력 후 현재 홀 저장. 장부에서 Gross 5·−1P와 Gross 4·+1P, 양쪽 입력분 1/9 확인. 새로고침 후 같은 장부를 확인. 스코어카드를 다시 열면 2번 홀 두 선수 모두 저장 전 |
| 중간 후보 · Chrome | 사용한 설정으로 되돌아간 후 같은 라운드를 열었고 기록 1건. 파 4→5 초안을 편집하다 결과 보기 시 이동 차단. 변경을 저장한 뒤 두 선수 5타 확인 |
| 로컬 자동 | 단위·통합 87/87, 타입·빌드·구성 검사 통과. 의존성 advisory 전체 0건. 후보 브라우저 124건 수집, Chromium 권한 오류 1100과 WebKit 시작 종료 134로 회귀 실행 미확인 |
| 공개 앱 | v015 HTTP 자산 10개와 보안 헤더 4개, SW 캐시 버전 대조. 신규 origin 기능 44건의 통과 결과는 아직 없음. 실물 기기·실제 필드/스크린 카드 정확도와 저메모리 검증 보류 |

Figma에는 기존 확인분 30개 프레임에 아래 3개를 추가해 총 33개가 됐다. 390×844 화면과 구현 문구 14개를 대조했다. 동일 백업의 적용 버튼이 비활성 상태이고 프로토타입 이동도 없는 것을 확인했다.

- [이미 시작한 라운드](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=86-1315)
- [환산 범위를 넘는 기존 기록과 복구 사본](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=86-1332)
- [동일 백업을 다시 선택한 경우](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=86-1350)

운영 엔진 2.1.0과 후보의 보존 모듈은 GitHub blob SHA `1759224eb01c4b85bbe5ebbbf7e585279738704e`가 일치한다. 12월 무료 사용 기간은 한국 시각 1일 오전 9시에 시작한다. 계정의 실제 잔여량 및 워크플로 시작·완료는 별도 증거로 판정한다. [운영 앱](https://notch-ave.pages.dev/) · [GitHub 청구 주기](https://docs.github.com/en/billing/concepts/billing-cycles)

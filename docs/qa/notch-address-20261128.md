# Notch 주소 변경과 기록 이전 · 2026-11-28 KST

## 반영한 내용

- 사용자 요청: 초기 임시 이름 `golf-ledger`를 현재 URL과 Cloudflare 프로젝트 이름에서 제거한다.
- 새 Cloudflare Pages 프로젝트: `notch`. 생산 주소: **https://notch-ave.pages.dev/**. Preview 별칭을 운영 주소로 사용하던 구조를 해소했다.
- `notch`로 프로젝트를 만들자 Cloudflare가 `notch-ave.pages.dev`를 배정했다. `notch.pages.dev`의 소유자는 조사하지 않았다. 공식 Direct Upload 문서는 이름이 이미 사용 중이면 임의 접미사를 붙인다고 설명한다.
- 기존 프로젝트 이름은 `golf-ledger` → `notch-legacy`로 변경했다. Rename 대화상자의 “This will not impact any hostnames or deployments.” 안내와 변경 후 Name 값을 확인했다. 기존 배포·주소를 삭제하거나 새 주소로 강제 리다이렉트하지 않았다.
- GitHub 저장소 About의 Website, README, 현황, 배포 절차, 과제 자료의 현재 주소를 갱신했다. 과거 릴리스의 URL과 검증 이력은 당시 증거로 보존한다.

| 구분 | 주소 | 역할 |
|---|---|---|
| 현재 production | https://notch-ave.pages.dev/ | 이후 사용할 기본 주소 |
| 직전 사용자 주소 | https://notch.golf-ledger-498.pages.dev/ | 기존 데이터 내보내기·이전 확인 |
| 최초 production | https://golf-ledger-498.pages.dev/ | 해당 주소에서 작성한 기존 데이터 내보내기 |

## 배포와 검증

- 앱 소스: `c0012746e6f48d5091a0684c133cee064181b913`, 앱0.2.0, 엔진2.1.0. 앱 동작을 변경하지 않았다.
- 배포 ID: `8a510a76-8f82-4085-a489-6706f0686855`.
- 고정 배포: https://8a510a76.notch-ave.pages.dev/.
- ZIP: v014 CI에서 검증한 원본 `notch-pages.zip`을 재사용했다. SHA-256 `f61d5b46a5a37087502da952016251efcd584cf3c6f52ad25428bb3b9799f717`, `_headers` 포함 11개 파일 업로드 성공.
- Cloudflare 배포 성공과 새 주소의 한국어 ‘나의 라운드’ 홈을 실제 Chrome 화면에서 확인했다.
- 신규 origin의 실제 Chrome UI에서 홈, 빈 사진 교정, 빈 결과 장부, 설치·도움말, 백업·복원 화면을 확인했다. 도움말의 버전0.2.0과 현재 저장 hostname `notch-ave.pages.dev`도 일치했다. 가상 라운드나 사용자 실제 기록을 이 브라우저에 추가하지 않았다.
- 신규 origin 자동 검증은 **미실행/환경 차단**이다. [공개 검증 46120161943](https://github.com/andrew427dev/Notch/actions/runs/46120161943)은 3초 안에 종료됐으며 job `140902702423`의 steps가 비어 있다. GitHub 화면은 최근 결제 실패 또는 spending limit 상향 필요로 job을 시작하지 못했다고 안내했다. 정확히 어느 계정 결제 원인인지는 확인하지 않았다.
- 같은 커밋의 [전체 CI 46120161904](https://github.com/andrew427dev/Notch/actions/runs/46120161904)도 steps 없이 종료됐다. 새 hostname의 HTTP 자산 해시·응답 헤더·Chromium/WebKit 오프라인·공개44건 회귀를 통과했다고 주장하지 않는다. 비용 한도·결제·저장소 공개 범위를 바꾸지 않았다. 기존 v014의 48/92/88 통과는 동일 산출물에 대한 과거 근거다.
- 재개할 검증: GitHub 실행 제한 해소 후 최신 main의 `Verify published Pages assets`를 실행한다. 새 주소 한 origin × 두 엔진 ×22 시나리오로 공개44건과 자산·헤더·오프라인을 확인한다. iOS 설치 workflow도 새 주소로 갱신했지만 이번에는 실행하지 않았다.
- 내부 IndexedDB 이름 `golf-ledger`, 스키마1, 캐시 `golf-ledger-ca617a15df9f4222`는 기존 데이터·산출물 호환을 위해 그대로 둔다. 이는 공개 URL이나 프로젝트 표시 이름이 아니다.

## 기존 기록을 옮기는 순서

1. 기록을 작성하던 **기존 주소·기존 기기·기존 브라우저 또는 설치 PWA**를 연다. 다른 브라우저/주소에서 빈 보관함이 보이는 것은 기존 기록 삭제를 의미하지 않는다.
2. 작성 중인 타수와 사진 교정을 먼저 저장/적용한다. 설정 초안만 있다면 필요한 내용을 실제 라운드로 저장한다. 백업은 저장된 라운드·프리셋을 포함하며 **사진 원본·작성 중 초안은 포함하지 않는다**.
3. `라운드 기록 → 백업 및 복원 → 백업 내려받기`에서 JSON을 보관한다. 두 기존 주소에 각각 기록이 있으면 각 주소에서 별도 파일로 내보낸다.
4. 새 주소 https://notch-ave.pages.dev/ 에서 `라운드 기록 → 백업 및 복원 → 백업 파일 열기`를 누른다.
5. 기본 복원 방식 `기존 기록과 병합`의 추가·동일·충돌 안내를 확인하고 `병합 확인`을 누른다. 같은 ID의 내용이 충돌하면 바로 전체 교체하지 말고 어느 기록을 보존할지 확인한다. 기존 기록 전체 교체는 새 보관함을 대체하는 선택이다.
6. 라운드 수·프리셋 수와 중요한 라운드의 타수·결과·확정/정정 이력을 다시 연다. 새 주소에서도 백업을 한 번 더 보관한다.
7. 새 주소를 홈 화면에 설치하고 온라인에서 한 번 실행한다. 기존 설치 아이콘은 자동으로 새 주소를 가리키지 않는다. 새 앱의 기록을 확인하기 전에는 이전 사이트 데이터나 설치본을 삭제하지 않는다.

현재 실제 사용자 기록의 백업·이전을 대신 실행하지 않았다. 사용자의 열린 입력/사진 화면을 변경하지 않았다. 자동 QA의 가상 기록 검증은 실제 데이터 이전 완료를 뜻하지 않는다. 기존 두 주소 사이에도 자동 동기화가 없다.

## 주소 선택의 한계

Cloudflare 프로젝트 표시 이름 변경은 기존 `pages.dev` hostname을 변경하지 않는다. 새 프로젝트의 무료 주소에는 중복 방지 접미사가 붙을 수 있다. 접미사까지 없는 원하는 브랜드 주소를 사용하려면 보유 또는 별도 확보한 사용자 지정 도메인을 연결하는 방법이 있으며, 이번 작업에서 도메인을 구매하거나 유료 서비스를 추가하지 않았다.

공식 근거:

- https://developers.cloudflare.com/pages/platform/known-issues/
- https://developers.cloudflare.com/pages/get-started/direct-upload/

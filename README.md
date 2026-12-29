# Notch · 노치

4~6명이 함께 치는 골프 라운드에서 스트로크 정산을 홀마다 바로 계산하는 모바일 웹앱입니다. 기록은 사용 중인 브라우저에만 저장되며, 결제나 송금 기능은 없습니다.

0.5.0부터 화면과 계산을 새로 바꿨습니다. 0.4.3까지의 앱은 [v022 릴리스](https://github.com/andrew427dev/Notch/releases/tag/v022-notch-043)와 이전 커밋에 있습니다.

## 기능

- 3·6·9·18홀, 홀마다 파3~파6 선택
- 타당 금액, 버디·니어리스트 보너스, 경기 후 핸디캡 설정
- 버디나 배판 기준 타수가 나오면 2배. **다음 홀** 또는 **조건이 나온 홀** 중 선택
- 저장한 홀 정정과 정정 전후 금액 비교
- 새로고침 후 이어 하기, 오프라인 실행

한 기기에 경기 하나만 보관합니다.

## 0.4.3 이하에서 쓰던 기록

새 앱에서는 이전 기록을 열 수 없습니다. 이전 기록은 지우지 않으며, 기록이 있는 기기에서는 첫 화면의 **이전 기록 내려받기**로 파일을 받을 수 있습니다. 받은 파일은 [0.4.3 고정 주소](https://ed4665a6.notch-ave.pages.dev/#/backup)에서 복원합니다.

## 개발

Node 22.13 이상이 필요합니다.

```sh
npm ci
npm run dev
```

| 목적 | 명령 |
|---|---|
| 타입 검사, 코드 검사 | `npm run typecheck`, `npm run lint` |
| 계산 검산 | `npm test` |
| 빌드(오프라인용 `sw.js` 포함) | `npm run build` |
| 브라우저 시험(빌드 뒤) | `npm run e2e` |

브라우저 시험은 처음에 `npx playwright install chromium webkit`이 필요합니다.

## 구조

- `src/lib/scoring.ts` — 정산 계산. 화면과 분리된 순수 함수
- `src/lib/storage.ts` — 경기 저장과 여러 탭의 동시 저장 보호
- `src/lib/legacy.ts` — 0.4.3 이하 기록 읽기 전용
- `index.html` — 스플래시. 로고는 `public/notch.svg` 하나를 함께 사용
- `scripts/cache.mjs` — 빌드 결과로 오프라인용 서비스 워커 생성

로고와 스플래시의 기준은 [브랜드 문서](docs/BRAND.md)에 있습니다. `dist`를 Cloudflare Pages 프로젝트 `notch`에 올려 운영합니다.

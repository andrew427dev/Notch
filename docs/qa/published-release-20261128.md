# 병합·공개 배포 검증 · 2026-11-28 KST

사용자가 남은 작업 1·2 진행을 지시한 뒤 중지된 배포 작업을 재개했다. PR #1은 main에 병합했고 기존 두 Pages origin에 같은 CI 빌드를 업로드했다. 사용자 개인 보관함과 저장소 공개 범위는 변경하지 않았다.

## 버전과 배포

| 구분 | 근거 |
|---|---|
| PR | https://github.com/andrew427dev/Notch/pull/1 · merged |
| 앱 배포 소스 | `6880119433794c92e96a6b2c2d96532bfb487438` |
| 수정 구현 | `e0c63ec88fe5fd351c758b568ed2eaba20b309db` |
| main 빌드 검증 | [46044944210](https://github.com/andrew427dev/Notch/actions/runs/46044944210): 단위·통합 43/43, 타입·빌드, Chromium/WebKit 70/70 |
| 캐시 버전 | `golf-ledger-2f5ea950a2c9b4c5` |
| Production | https://golf-ledger-498.pages.dev/ · `84f67a46-27a1-4bc3-bb0f-1b52679e18da` |
| 사용자 주소 | https://notch.golf-ledger-498.pages.dev/ · preview `notch` · `f599fd85-af5d-4110-ac6f-d21abc6a382a` |
| CI 아티팩트 | 15221194679 · SHA-256 `dc33e726497c85e02a55213910cd7daae729abb83400b1a9ff2fd9939d0add4a` |
| 내부 업로드 ZIP | SHA-256 `4a000df1119327c828fcd1b84b30ceb8c93acd2e9601fc9ad79ecd01dfabe7e0` |
| 공개 검증 코드 | `297f1be5d2476e5dbae538a619a8a86c27f7aef6` · 앱 코드와 빌드를 변경하지 않은 시험/릴리스 기록 추가 |
| 공개 검증 실행 | https://github.com/andrew427dev/Notch/actions/runs/46099283421 |

GitHub에서 내려받은 외부 아티팩트 ZIP의 해시를 확인한 뒤 내부 `notch-pages.zip`을 추출했다. Cloudflare 대시보드에서 Production과 Preview notch에 각각 11/11 파일 업로드·Success를 확인했다. Direct Upload이므로 git push만으로 배포 완료로 판단하지 않았다. HTTP 비교 대상은 10개 정적 자산이며 `_headers`는 Cloudflare가 소비하는 설정 파일이라 응답 자산 목록에서 제외했다.

## 공개 환경 자동 시험

**통과: 44/44, 실패0, 재시도0.** 11개 시나리오 × 2개 origin × Chromium/WebKit. 자산·헤더·메뉴·오프라인 검사도 통과했다. [실행 로그 발췌](published-release-20261128.log)에 결과를 보존했다. [HTML 시험 리포트·홈 캡처](https://github.com/andrew427dev/Notch/actions/runs/46099283421/artifacts/15245385528)는 CI의 3일 보존 산출물이다. 검증 코드 추가 후 [main 재검증 46099283416](https://github.com/andrew427dev/Notch/actions/runs/46099283416)도 성공했다.

1. 새 WebKit 세션에서 두 주소 모두 로그인 없이 HTTP 200. 빈 보관함의 사진 교정·결과 장부 목적지를 검사했다.
2. 두 origin의 HTML·JS·CSS·OCR worker·manifest·아이콘·SW 자산 10개씩 SHA-256와 MIME이 CI 산출물과 일치했다.
3. 두 origin의 CSP·nosniff·no-referrer·X-Frame-Options DENY 응답 및 정확한 서비스 워커 버전을 확인했다.
4. 각 origin에서 Chromium/WebKit 서비스 워커 제어·정확한 캐시 생성을 확인한 뒤 네트워크 차단을 검증하고 오프라인 홈·새 라운드 화면을 열었다. WebKit은 기존 networkGate를 사용했다.
5. 기본 E의 현재 홀 확정, 파3/5·Net, 미진행 홀 보존, 잘못된 0타 차단, 저장 실패 초안 보존·저장 지연 잠금, 사진 개별 삭제·충돌 승인 초기화, 원본 초점, Stableford 19/18점과 정산0P, 게임별 룰 필드, 프리셋·확정·정정·백업 복원, 손상 백업 거부를 두 origin×두 엔진에서 실행했다.

자동 시험은 매번 별도 브라우저 컨텍스트와 가상 데이터를 사용한다. 실제 친구 사용자 시험 또는 실물 iPhone·Android 검증으로 계산하지 않는다. 사진 시험은 생성 표본이며 모든 실물 사진 양식의 정확도 증거가 아니다. main의 70건과 공개 환경의 시험은 일부 시나리오를 재사용하므로 독립 기능 수로 합산하지 않는다.

## 배포 전 기록의 업데이트 보존

기존 IAB에 남아 있던 가상 QA 기록 3개를 새 배포에서 다시 열었다. 새로고침 후 DOM의 앱 파일이 `assets/index-C0XgiXkq.js`인 것을 확인했다.

| 기존 기록 | 새 버전에서 확인한 결과 |
|---|---|
| F1 확정 원본 | 총타36/37, +10/−10P, 정정 사본 만들기 표시 |
| 같은 원본의 정정본 | 총타35/37, +20/−20P |
| F1 변경 룰 | +40/−40P |

사용자의 실제 개인 기록은 시험 대상으로 수정하지 않았다. 과거 1.0/1.1/2.0 엔진 기록은 원래 계산기를 유지하며 이번 2.1 계산 수정으로 자동 재계산되지 않는다. 주소 두 개는 여전히 각각 별도 IndexedDB를 사용한다.

## 남은 범위

- 실제 친구 1명 이상: 평소 방식과 동일 과제를 수행한 정확도·시간·편의성 및 피드백.
- 실물 휴대전화: 설치, 키보드, 앱 종료/재실행, 비행기 모드 입력·복원.
- 비식별 실제 카드와 정답: 교정 전/후 정확도 및 큰 사진 메모리 시험.
- 해당 결과 반영 후 최종 DOCX·실제 3분 이내 시연 영상·버전 동결·제출 준비. LMS 제출은 미수행.
- 편집 홀 위치의 새로고침 연속성은 추가 UX 검토 사항이다. 통계는 정정 가족별 보관 순서상 마지막 확정본을 사용한다.

## 롤백 근거

직전 Production `090893b8-7808-4750-8d99-0cb7997c9447`, Preview notch `80763224-e083-466e-9a3a-67d1318caaf8`를 대시보드에서 확인했다. 새 기록에 엔진 2.1이 생길 수 있으므로 과거 엔진만 아는 앱으로 돌리기 전 새 백업 호환성을 검토해야 한다. 이번 작업에서 롤백이나 사이트 데이터 삭제는 수행하지 않았다.

# 운영 iOS 홈 화면 설치 검사

iPhone 시뮬레이터의 Safari에서 운영 주소를 열고, 공유 메뉴에서 홈 화면에 추가한 뒤 SpringBoard 아이콘을 누른다. 독립 앱에서 ‘새 라운드’를 열어 ‘라운드 시작’ 버튼이 보이는지 확인한다. UI 검사가 통과하면 운영 주소의 전체 화면 WebClip도 확인한다.

## 2026-12-01 실패 기록

iPhone 17 Pro · iOS 26.2 시뮬레이터에서 운영 주소와 ‘나의 라운드’가 열렸다. ‘More’와 ‘Share’를 누른 뒤 Safari가 접근성 트리에 공유 팝오버만 노출했다. 기존 검사가 팝오버 안에서 여섯 번 드래그한 후에도 설치 항목을 찾지 못했고, WebClip 목록은 비어 있었다. 실행 시간은 9분이었다. [운영 v015 설치 검사](https://github.com/andrew427dev/Notch/actions/runs/46596009266)

이전 주소에서 성공한 실행은 같은 모델·OS에서 Safari 전체를 위로 쓸어 올린 뒤 설치 항목을 눌렀다. 이번 수정은 해당 제스처를 복원한다. 접근성 트리에 버튼이 없으면 공유 팝오버 안에 실제 표시된 영문 항목을 Apple Vision으로 읽고 정확히 일치하는 문구만 누른다. 러너에 설치된 Xcode마다 사용 가능한 iPhone 목록을 조회한다. 지원 가능한 최신 iOS 런타임 기준으로 동일한 SDK를 우선하며, 같은 주 버전의 더 높은 SDK에서도 해당 기기가 사용 가능하면 검사한다. 사용 가능한 런타임과 실제 선택한 SDK·기종을 출력한다. [과거 주소의 성공 실행](https://github.com/andrew427dev/Notch/actions/runs/45011526444)

수정본의 Swift 빌드와 운영 주소 재검사는 대기 중이다. 실물 iPhone 설치·오프라인 저장은 별도 확인이 필요하다.

## 2026-12-01 두 번째 실행

Xcode와 SDK 26.2에서 iPhone 17 Pro(iOS 26.2)의 공유 메뉴를 열고 설치 항목과 Add 버튼을 눌렀다. 홈 아이콘을 찾을 때 SpringBoard가 앱 전환기와 Safari 카드를 표시했고 모든 아이콘 조회가 비어 있었다. 운영 WebClip 조회 결과도 비어 있었다. 독립 앱 실행까지 도달하지 못했다. [실행 46607271553](https://github.com/andrew427dev/Notch/actions/runs/46607271553)

후속 검사는 설치 양식의 운영 URL과 표시된 웹 앱 옵션, 확인 버튼이 닫혔는지부터 검사한다. 홈 아이콘을 기다리고 필요하면 홈 버튼을 한 번 누른 뒤 설치한 아이콘을 찾는다. 실패 시 XCTest 첨부와 시뮬레이터 최종 화면을 GitHub Actions에서 하루 보관한다. 수정한 검사의 실제 설치 결과는 별도로 확인해야 한다.

## 2026-12-01 Safari 공유 메뉴 회귀

같은 iPhone 17 Pro·iOS 26.2에서 앞선 실행은 Safari 도구 막대의 ‘More → Share’를 거쳐 홈 화면 아이콘에서 독립 앱을 열었다. 시뮬레이터에 운영 주소의 전체 화면 WebClip 한 개가 남았다. [성공 실행 46611043462](https://github.com/andrew427dev/Notch/actions/runs/46611043462)

이후 v015 재검사의 XCTest 녹화에는 ‘View Bookmarks, Share Menu, and Open Tabs’라는 Safari 초기 안내가 보인다. 첫 ‘More’ 탭은 안내만 닫았고, 검사가 이어서 연 ‘Page Menu’에는 ‘Share’ 대신 ‘MoreMenuItem’이 보였다. 공유 시트와 설치 단계에는 도달하지 못했다. [실패 실행 46630505833](https://github.com/andrew427dev/Notch/actions/runs/46630505833)

검사는 누를 수 있는 공유 항목이 보일 때까지 메뉴 전환을 기다린다. 첫 탭 뒤 도구 막대가 그대로면 ‘More’를 한 번 더 누른다. 페이지 메뉴 경로에서는 해당 메뉴 안의 ‘MoreMenuItem’을 열고 실제 공유 항목을 확인한다. 홈 화면 추가, 아이콘 실행, 독립 앱의 라운드 화면과 전체 화면 WebClip은 각각 기존 단언으로 확인한다. 워크플로는 운영 서비스 워커의 SHA-256을 UI 검사 전후에 기록한다. 이 값을 배포 명세의 `assets["sw.js"]`와 대조하면 검사 당시 운영 버전을 식별할 수 있다.

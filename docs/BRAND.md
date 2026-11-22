# Notch · 노치

![버디 스코어를 모티프로 한 필드·스크린 시작 화면과 4인 입력 화면](notch-brand.png)

Par 4를 3타로 마치면 버디(−1)다. 노치의 심볼은 스코어카드에서 버디를 표시하는 원, 마이너스 기호, 숫자 1을 닮은 골프 깃대로 구성한다. 깃발 끝에는 V자 눈금을 남겼다. 시작 화면의 4와 3은 브랜드를 설명하는 고정 예시다. 사용자의 라운드나 장부에 쓰지 않는다.

| 용도 | 기기 라이트 모드 | 기기 다크 모드 |
|---|---|---|
| 시작 화면 | 화이트 #FFFFFF | 딥 네이비 #141625 |
| 앱 바탕 / 카드 | #F6F6FD / #FFFFFF | #141625 / #202335 |
| 깃발과 워드마크 | 잉크 #202334 | 화이트 #F4F5FF |
| 버디 원 | 인디고 #4B55CE | 라이트 인디고 #AEB6FF |

시작할 때 원을 420ms 동안 긋고 약 1.8초 뒤 홈을 연다. 스플래시와 홈은 기기의 밝기 모드 변경을 즉시 따른다. 홈은 제목에서 시작해 라운드와 최근 기록을 순서대로 배치한다. 850px 이상에서는 왼쪽 탐색과 오른쪽 빠른 시작을 펼치며, 좁은 화면에서는 하단 탐색과 한 열을 사용한다. 모션 감소 설정에서는 완성된 심볼을 바로 표시한다. 시작 화면 하단 설명은 ‘한 타 한 타, 우리만의 룰로.’이다. 헤더에는 심볼과 이름을 함께 쓰고, 설치 아이콘에는 심볼을 단독으로 쓴다.

- [1차 확정 시안](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=52-1117)
- [Figma 브랜드 원본](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=46-890)
- [편집 가능한 설치 아이콘](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=46-927)
- [필드 시작 프로토타입](https://www.figma.com/proto/lnxy0SuEb4FUmj7i4HYW22/Notch?node-id=39-1071&starting-point-node-id=39%3A1071)
- [스크린 시작 프로토타입](https://www.figma.com/proto/lnxy0SuEb4FUmj7i4HYW22/Notch?node-id=39-1075&starting-point-node-id=39%3A1075)
- [웹 SVG](../public/notch.svg) · [운영 PWA](https://golf-ledger-498.pages.dev/)

웹은 한 SVG의 원과 깃발을 각각 참조해 테마 색과 애니메이션을 적용한다. 설치용 아이콘을 갱신할 때 Figma의 512px 아이콘 프레임을 public/icon-512.png로 내보낸 뒤 Pillow가 설치된 Python으로 scripts/icons.py를 실행하면 180·192px를 생성한다.

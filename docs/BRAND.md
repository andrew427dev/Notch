# Notch · 노치

![버디 스코어를 모티프로 한 필드와 스크린 시작 화면](notch-brand.png)

Par 4를 3타로 마치면 버디(−1)다. 노치의 심볼은 스코어카드에서 버디를 표시하는 원, 마이너스 기호, 숫자 1을 닮은 골프 깃대로 구성한다. 깃발 끝에는 V자 눈금을 남겼다. 시작 화면의 4와 3은 브랜드를 설명하는 고정 예시다. 사용자의 라운드나 장부에 쓰지 않는다.

| 용도 | 필드 | 스크린 |
|---|---|---|
| 바탕 | 종이색 #FFF5E8 | 자두색 #30202B |
| 깃발과 워드마크 | 버건디 #642B42 | 크림 #FFF1DF |
| 버디 원 | 테라코타 #B4482E | 코럴 #FF9678 |

시작할 때 원을 420ms 동안 긋고 홈을 연다. 모션 감소 설정에서는 완성된 심볼을 바로 표시한다. 시작 화면 하단 설명은 ‘골프 스코어 기록 · 모임 포인트 계산’이다. 헤더와 설치 아이콘에는 심볼만 축소해 사용한다.

- [Figma 브랜드 원본](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=46-890)
- [편집 가능한 설치 아이콘](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=46-927)
- [필드 시작 프로토타입](https://www.figma.com/proto/lnxy0SuEb4FUmj7i4HYW22/Notch?node-id=39-1071&starting-point-node-id=39%3A1071)
- [스크린 시작 프로토타입](https://www.figma.com/proto/lnxy0SuEb4FUmj7i4HYW22/Notch?node-id=39-1075&starting-point-node-id=39%3A1075)
- [웹 SVG](../public/notch.svg) · [운영 PWA](https://golf-ledger-498.pages.dev/)

웹은 한 SVG의 원과 깃발을 각각 참조해 테마 색과 애니메이션을 적용한다. 설치용 아이콘을 갱신할 때 Figma의 512px 아이콘 프레임을 public/icon-512.png로 내보낸 뒤 Pillow가 설치된 Python으로 scripts/icons.py를 실행하면 180·192px를 생성한다.

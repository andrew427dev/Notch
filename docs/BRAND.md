# Notch · 노치

![노치의 필드·스크린 스플래시](notch-brand.png)

한 타를 새기는 눈금을 N의 오른쪽 기둥에 넣었다. 필드는 아이보리(#F7F7F2)에 네이비(#182E41), 스크린은 네이비에 라임(#D3F47C)을 사용한다. 앱 아이콘은 같은 네이비·라임 조합이다.

- [편집 가능한 심볼과 화면](https://www.figma.com/design/lnxy0SuEb4FUmj7i4HYW22?node-id=38-890)
- [필드 시작 프로토타입](https://www.figma.com/proto/lnxy0SuEb4FUmj7i4HYW22/Notch?node-id=39-1071&starting-point-node-id=39%3A1071)
- [스크린 시작 프로토타입](https://www.figma.com/proto/lnxy0SuEb4FUmj7i4HYW22/Notch?node-id=39-1075&starting-point-node-id=39%3A1075)

[SVG 원본](../public/notch.svg) 하나를 앱 헤더, 시작 화면, 설치 아이콘에 사용한다. 설치 아이콘 PNG 180·192·512px는 `python3 scripts/icons.py`로 재생성한다. 시작 화면은 웹 문서 첫 화면에 표시되고, 모션 감소를 선택하면 눈금 애니메이션을 생략한다. 운영 주소·PWA 식별자·IndexedDB·백업 포맷은 기존 설치본과 호환된다.

[프로덕션](https://golf-ledger-498.pages.dev/) · [고정 배포](https://6a0e42ea.golf-ledger-498.pages.dev/) · [코드 CI](https://github.com/andrew427dev/golf-ledger/actions/runs/45018610178)

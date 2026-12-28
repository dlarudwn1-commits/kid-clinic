# 우리 아이 병원 찾기

**버튼 한 번이면 지금 문 연 가까운 소아과와 24시 동물병원을 찾아 바로 전화합니다.**

## 문제

일요일 저녁 아이에게 열이 나거나 밤에 반려동물이 아프면 AI에게 “분당 소아과 추천해 줘”라고 묻게 됩니다. AI는 병원 이름을 알려 주지만 지금 문을 열었는지는 따로 확인해야 합니다. 이 앱은 AI가 말한 병원을 공공자료의 진료 시간과 맞춰, 갈 수 있는 곳과 헛걸음할 곳을 가려 줍니다.

## 쓰는 법

1. ‘아이가 아파요’나 ‘반려동물이 아파요’를 누릅니다.
2. 내 위치에서 가까운 곳이 나옵니다. 소아과는 지금 진료 중인 곳, 동물병원은 24시로 표시된 곳부터입니다.
3. ‘전화하기’를 눌러 확인하고 갑니다.

홈 화면에 추가하면 앱처럼 열립니다. 로그인은 없으며 위치는 기기 안에서만 쓰고 보내지 않습니다.

## 자료 출처

| 자료 | 출처 | 쓰는 범위 |
|---|---|---|
| AI가 말한 병원 | [GenRank.com](https://www.genrank.com) API v2 | 소아과·동물병원 분야의 지역 질문. 이름과 답의 수만 저장하고 답변 원문은 저장하지 않음 |
| 소아과 진료 시간, 달빛어린이병원 | [국립중앙의료원 전국 병·의원 찾기 서비스](https://www.data.go.kr/data/15000736/openapi.do) | 이름, 전화, 주소, 좌표, 요일별·공휴일 진료 시간 |
| 동물병원 | [행정안전부 동물병원 조회서비스](https://www.data.go.kr/data/15154952/openapi.do) | 영업 중인 곳의 이름, 전화, 주소, 좌표. 휴대전화 번호는 싣지 않음 |

모두 공식 API로 받습니다. AI가 많이 말했다는 것은 진료를 잘한다는 뜻이 아니며, 이 앱은 병원을 추천하거나 증상을 판단하지 않습니다.

## 움직이는 방식

매주 월요일 GitHub Actions가 자료를 받아 저장하고 정적 화면을 만듭니다. 이용자가 앱을 열 때는 외부 API를 부르지 않으므로 API가 멈춰도 마지막 자료로 열립니다. 병원 자료는 지역 칸으로 나눠 내 둘레만 내려받습니다.

쓴 GenRank.com API 경로(바탕 주소 `https://www.genrank.com/api/v2`):

| 경로 | 쓰는 곳 |
|---|---|
| `GET /regions` | 소아과(`services-health-pediatrics`)와 동물병원(`services-pets-vets`)을 재고 공개한 지역 고르기 |
| `GET /questions/{분야}--{지역}/results` | 그 지역 질문에 AI가 답한 병원 이름과 답의 수 |

## 실행 방법

Node.js 22 이상이 필요합니다.

```sh
npm ci
npm test
npm run build        # dist/ 에 앱을 만든다. 저장된 자료를 쓰므로 열쇠가 없어도 된다
npx serve dist
```

자료를 새로 받으려면 `GENRANK_API_KEY`로 `npm run fetch:ai`, `DATA_GO_KR_KEY`(공공데이터포털 인증키)로 `npm run fetch:public`을 실행합니다. 두 열쇠는 GitHub Actions의 Secrets에만 둡니다.

`npm run build:fixture`는 지어낸 병원으로 시험용 앱을 만들고, `node scripts/check-screens.mjs`는 그 앱을 폭 390과 1280에서 끝까지 눌러 봅니다(Playwright 필요).

## 쓴 AI 도구와 범위

- Claude Code(Anthropic): 코드, 화면, 그림, 시험, 문서 작성.
- 앱이 움직이는 동안에는 AI를 부르지 않습니다. 병원 이름 맞추기와 진료 시간 계산은 정해진 규칙으로만 합니다.

## 글꼴

주아체와 IBM Plex Sans KR(SIL Open Font License 1.1)을 함께 싣습니다.

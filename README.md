# English Learning Helper for Korean

영화와 일상에서 실제로 쓰는 영어 표현과 단어를 한 번에 하나씩, 랜덤으로 보여주는 한국인용 영어 학습 사이트입니다.

- 표현마다 한국어 뜻, 짧은 영어 풀이, 예문과 번역, 뉘앙스·유래 팁을 보여줍니다
- 🔊 버튼으로 브라우저 음성 발음을 들을 수 있습니다
- 난이도(전체 / 초급 / 중급 / 고급)를 골라 볼 수 있고, 마지막 선택을 기억합니다
- 다음 표현: 버튼, 스페이스바, → 키, 모바일에서는 왼쪽으로 스와이프
- 빌드 도구 없는 정적 사이트라서 어디에나 그대로 올릴 수 있습니다

## 구조

```
index.html             화면과 동작 전체
favicon.svg            파비콘
apple-touch-icon.png   iPhone 홈 화면 아이콘
source/                원본 데이터 (분류별 JSON, 사람이 편집)
  PLAN.md              분류·난이도별 목표 개수와 작성 기준
scripts/build.mjs      source/ → data/ 변환 (검사, 중복 제거, 섞기, 500개씩 나누기)
data/                  사이트가 불러오는 데이터 (빌드 결과, 직접 고치지 않음)
  manifest.json
  {beginner|intermediate|advanced}/{n}.json
```

사이트는 선택한 난이도의 `data/` 파일 하나(500개, 압축 후 약 100KB)만 불러오고, 거의 다 보면 다음 파일을 미리 불러옵니다.

## 데이터 추가하기

1. `source/PLAN.md`의 형식과 기준에 맞춰 `source/`에 JSON 파일을 추가합니다.
2. 파일만 검사하기 (`data/`는 바꾸지 않음):
   ```bash
   node scripts/build.mjs --check source/새파일.json
   ```
3. 사이트 데이터 다시 만들기:
   ```bash
   node scripts/build.mjs
   ```

형식 오류가 하나라도 있으면 빌드는 실패하고 `data/`를 건드리지 않습니다. 중복 표현은 먼저 나온 것만 남깁니다.

## 로컬에서 보기

`data/`를 `fetch`로 불러오기 때문에 `index.html`을 파일로 직접 열면 동작하지 않습니다. 간단한 서버를 띄워서 보세요.

```bash
python3 -m http.server 5173
```

그다음 http://localhost:5173 을 엽니다.

## 배포

정적 파일 그대로 Vercel에 배포합니다. `.vercelignore`로 `source/`와 `scripts/`는 배포에서 뺍니다.

## 진행 상황

목표는 3만 개(표현 1만 5천 + 단어 1만 5천, 초급 30% · 중급 45% · 고급 25%)이고, 지금 약 7,300개가 들어 있습니다. 예문은 모두 직접 지은 문장이며, 실제 영화·드라마 대사는 옮기지 않았습니다.

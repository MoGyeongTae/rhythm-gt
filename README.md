# rhythm-gt

웹 기반 4키 리듬게임입니다. 곡 선택, 플레이, 결과까지 이어지는 1차 MVP입니다.

## 기술 스택

- React 19 + TypeScript + Vite
- PixiJS 8 (`@pixi/react`) — 스테이지와 노트 렌더링
- Web Audio API — 음원 재생과 합성, 게임 시간 기준(`AudioContext.currentTime`)
- Zustand — 화면 상태, 설정, 최고 기록

## 실행

```bash
npm install
npm run dev
```

## 조작

| 화면 | 키 |
| --- | --- |
| 곡 선택 | ↑ ↓ 곡, ← → 난이도, Enter 시작 |
| 플레이 | D F J K 레인 1~4, Space 일시정지, R 재시작, ESC 곡 선택 |
| 결과 | R 다시 플레이, ESC 곡 선택 |

키는 `event.code`로 읽으므로 한/영 상태와 무관합니다. 배속이나 오프셋 슬라이더에 포커스가 있으면 방향키는 슬라이더를 움직입니다. 토글에 포커스가 있으면 Space와 Enter로 켜고 끕니다.

오프셋은 노트 표시와 판정을 함께 늦춥니다. 입력이 계속 늦게 잡히면 +, 빠르게 잡히면 −로 맞춥니다.

곡 선택 화면에서 타격음과 FAST / SLOW 표시를 켜고 끌 수 있습니다. FAST / SLOW는 오차가 25ms를 넘을 때만 나타납니다. 설정은 localStorage에 저장합니다.

## 판정과 점수

| 판정 | 오차 | 정확도 가중치 | 콤보 |
| --- | --- | --- | --- |
| PERFECT | 50ms 이하 | 100% | 유지 |
| GOOD | 150ms 이하 | 70% | 유지 |
| BAD | 300ms 미만 | 30% | 끊김 |
| MISS | 300ms 이상 늦음 | 0% | 끊김 |

- 점수는 1,000,000점 만점입니다. 900,000점은 판정 가중치, 100,000점은 최대 콤보 비율로 줍니다.
- 랭크는 정확도 기준입니다. S 95% 이상, A 90% 이상, B 80% 이상, C 70% 이상, 나머지는 D입니다.
- 정확도 70% 이상이면 클리어입니다. 모든 노트를 PERFECT나 GOOD으로 치면 FULL COMBO입니다.
- 곡과 난이도별 최고 기록은 localStorage에 저장합니다.

## 곡 추가

`src/charts/`에 JSON 파일을 넣으면 파일 이름 순서로 목록에 나타납니다. 형식은 `src/charts/types.ts`의 `Song`입니다.

- 음원 파일을 쓰는 곡은 파일을 `public/`에 두고 `"audio": { "type": "file", "url": "/파일.mp3" }`로 적습니다.
- 합성곡은 `"audio": { "type": "synth", "score": … }`에 트랙별 패턴과 마디 순서를 적습니다.
- 노트는 `{ "time": 초, "lane": 0~3 }`입니다. 시각은 음원 시작 기준입니다.

## 구조

```
src/
├── App.tsx               # 화면 전환
├── useKeyDown.ts         # event.code 기반 단축키
├── audio/
│   ├── player.ts         # AudioContext 생명주기, 로드, 재생, 곡 시각
│   └── synth.ts          # 악보를 AudioBuffer로 합성
├── charts/               # 곡 JSON과 카탈로그
├── components/
├── game/
│   ├── controller.ts     # 오디오, 세션, 화면 상태 연결
│   ├── engine.ts         # 판정 세션(콤보, MISS, 결과)
│   ├── judgment.ts       # 판정 범위
│   ├── scoring.ts        # 점수, 정확도, 랭크
│   ├── playfield.ts      # 스테이지 치수와 레인
│   ├── Stage.tsx         # Pixi Application
│   ├── stageView.ts      # 노트, 마디선, 기어, 판정 표시 그리기
│   ├── hitEffects.ts     # 판정별 충격파와 스파크
│   └── textures.ts       # 노트와 이펙트 텍스처 생성
├── screens/              # 곡 선택, 플레이, 결과
└── store/                # 화면 상태, 설정, 최고 기록
```

## 스크립트

| 명령 | 설명 |
| --- | --- |
| `npm run dev` | 개발 서버 |
| `npm run build` | 타입체크 후 프로덕션 빌드 |
| `npm run lint` | ESLint |
| `npm run preview` | 빌드 결과 미리보기 |

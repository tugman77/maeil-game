# 맞고 보관본 (2026-12-03)

대표님 지시로 매일게임에서 뺀 맞고(화투 2인 고스톱) 전체 소스입니다. 밑줄로 시작하는 폴더라 GitHub Pages에는 공개되지 않습니다.

| 보관 위치 | 원래 위치 |
|---|---|
| `app/` (index.html·style.css·js/·cards/·card-style-preview.html) | `gostop/` |
| `gostop-guide.html` | `guide/gostop.html` |
| `tests/gostop*.test.js` | `tests/` |
| `tests/mobile-layout.browser.js`, `check_mobile_layout.py` | `tests/`, `tools/` (맞고 전용 화면 검수) |

마지막 공개 커밋 `f3bb233` 계열, 제거 직전 원격 main은 `b4f640a`. 사용자 기록 키 `maeil-game.gostop.*`는 브라우저에 그대로 남아 있어 다시 연결하면 이어집니다.

## 다시 연결하는 법

**가장 간단한 길**: 이 보관 커밋(메시지 "맞고를 매일게임에서 빼고 보관")을 `git revert <커밋>` → 충돌만 정리 → 아래 6번 검사.

손으로 할 때:
1. `git mv _archive/gostop/app gostop`, `git mv _archive/gostop/gostop-guide.html guide/gostop.html`, 검사 파일들을 `tests/`·`tools/`로 되돌린다. `.gitattributes`의 경로도 `gostop/cards/Hwatu_*.svg`로.
2. `games.json`에 한 줄 추가:
   `{"id": "gostop", "short": "맞고", "name": "맞고", "desc": "같은 달의 화투를 모아 컴퓨터와 점수 한 판", "icon": "🎴", "path": "gostop/", "status": "ready", "daily": true, "dailyDesc": "같은 패·같은 선 · 한 판을 마치면 완료", "tags": ["카드", "보드"], "added": "2026-11-25"}`
3. `sw.js` FILES에 `gostop/` 아래 모든 파일과 `guide/gostop.html` 추가, CACHE 번호 올리기.
4. `common/thumbs.js`: 맨 위 `const hwatuRoot = new URL('../gostop/cards/', document.currentScript.src).href;`, VIEWBOX에 `'gostop': '8 6 144 108'`, `function gostop()`(1·8·3월 광 세 장 그림), DRAW에 `gostop`. `common/thumbs.css`에 `.thumb-gostop { background: #dcebe1; }` / `[data-theme="dark"] .thumb-gostop { background: #233f32; }`.
5. `tools/start_screen.py` GAMES에 `('gostop', '맞고', '같은 달의 화투를 모아 컴퓨터와 점수로 즐기는 한 판.', False)`, `tools/make_guides.py`에 `GAMES.append(('gostop', ...))`·`PAGES['gostop']`(본문은 `gostop-guide.html`) 복원 후 `python3 tools/make_guides.py guide`. `about.html`의 게임 목록 줄과 「화투 그림 출처」 단락(CC BY-SA 4.0 표기 — 공개 시 필수) 복원.
6. `node tests/common.test.js && node tests/games.test.js && node --test tests/*.test.js`.

이전 버전 전체는 git 기록(`git show b4f640a:gostop/...`)에도 남아 있습니다.

# 틀린 그림 찾기 검사 기록 — 2026-12-16

전날 구현을 보존한 `a818e84`에서 이어서 검사했다. 다른 게임·기존 저장 형식·공통 시드 난수·스도쿠 생성기는 변경하지 않았다.

## 자동 검사

- `node --test tests/*.test.js`: **328개 통과, 실패 0개**. 전용 규칙 8개와 화면 흐름 5개 포함.
- `node tests/common.test.js`, `node tests/games.test.js`: 모두 통과. 게임 목록·가이드·오프라인 파일 연결 포함.
- `node sudoku/tests/game.test.js`, `node sudoku/tests/generator.test.js`, `node sudoku/tests/storage.test.js`: 모두 통과. 난이도별 100판·오늘의 문제 100일 검사 포함.
- `node --check .auto/browser-check.mjs`, `git diff --check`: 통과.

전용 검사는 원본 SVG 3종의 물체 24개, 난이도별 총 1,095판의 정답 영역과 실제 SVG 변화 일치, 365일 오늘의 도전 재현을 확인한다. 양쪽 그림 선택·오답·중복·힌트·되돌리기·4구역 확대·저장 복원·일시정지·손상 저장·저장 차단·완료 기록·한국 날짜 출석도 검사한다. Node의 화면 흐름 검사는 DOM 모형을 사용하므로 실제 화면 검수를 대신하지 않는다.

## 외부 화면 검사 대기

사용자 지시에 따라 샌드박스 안에서 Chrome을 실행하지 않았다. 실제 사진과 조작 결과는 아직 전달되지 않았다. 따라서 전체 작업 결과는 `incomplete`다.

실행기가 샌드박스 밖에서 다음을 실행한다.

```sh
node .auto/browser-check.mjs <작업폴더> <사진폴더>
node '/Users/kimjunsik/My World/00_운영/.auto/tools/shot.mjs' <작업폴더> <정적사진폴더> spot-differences/
```

조작 스크립트는 휴대폰 360×740 터치로 시작·오답·양쪽 그림 찾기·중복·힌트·되돌리기·확대·일시정지·새로고침 이어하기·완료·기록·오늘의 도전·큰 글씨·어두운 화면·출석을 확인한다. PC 1280×800에서는 시작·마우스 선택·Enter 선택·확대를 확인한다. 단계별 사진과 콘솔/스크립트/HTTP 오류·가로 넘침·44px 미만 터치 영역을 수집하고, 중단 시 실패 사진과 마지막 조작을 남긴다. 출력 마지막 줄은 `ok`, `steps`, `errors`가 있는 JSON이다.

사진과 JSON이 전달되면 가독성·배치·그림 변화·조작 성공을 검수하고 필요하면 수정 후 다시 검사한다. 모든 검사와 실제 화면 확인이 통과한 뒤에만 `.auto/result.json`을 `complete`로 변경한다. Claude 검수·push·배포 확인·completed 기록은 예약 실행기 측 다음 단계로 남겨 둔다.

## 커밋 제한

`git add`가 `.git/index.lock: Operation not permitted`로 실패했다. 권한 확대 후 add·commit 요청도 `approval request failed`로 거절되어 이번 변경은 미커밋 상태로 보존했다. 실행기는 쓰기 가능한 환경에서 `CLAUDE.md`, `DAILY_GAME_PLAN.json`, 이 검사 기록과 강제 추가가 필요한 `.auto/browser-check.mjs`를 작업 가지에 커밋해야 한다. push는 수행하지 않았다.

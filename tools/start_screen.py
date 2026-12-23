# 게임별 시작 화면 HTML(공통 구조)을 만든다. 각 게임 index.html의 <!-- 시작 화면 --> ~ </main> 부분을 바꾼다.
# 실행: python3 tools/start_screen.py  (게임을 추가하면 GAMES에 한 줄 추가)
import re, sys, os
ROOT = os.path.join(os.path.dirname(__file__), '..')

ICON_TEXT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 18 9 5h1.6l5 13M6 13.5h7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M16.5 18v-5.2M14 12.8h5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
ICON_MOON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>'
ICON_SOUND = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
ICON_HELP = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9.6 9.3a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .8-1 1.5v.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="16.9" r="1.2" fill="currentColor"/></svg>'

def block(gid, title, desc, stats=False):
    stats_btn = ' <button type="button" id="stats-btn" class="st-link">기록 보기</button>' if stats else ''
    extra = '<label class="formation-label" for="formation-select">내 포진 · 컴퓨터는 마상·상마 고정</label><select id="formation-select" class="formation-select"><option value="0">마상 · 상마 (기본)</option><option value="1">상마 · 마상</option><option value="2">마상 · 마상</option><option value="3">상마 · 상마</option></select>\n      ' if gid == 'janggi' else ''
    pre_extra = ''
    return f'''<!-- 시작 화면 (공통 구조: common/start.css · start.js, tools/start_screen.py로 생성) -->
  <main id="start-screen" class="st">
    <a href="../" class="st-back">← 게임 목록</a>
    <header>
      <h1 class="st-title">{title}</h1>
      <p class="st-desc">{desc}</p>
    </header>
    <!-- 대표 카드: 큰 그림 + 오늘의 도전 띠. 오늘의 도전을 끝낸 날엔 띠가 '게임 시작' 아래(#daily-done-slot)로 작게 내려간다 -->
    <div class="st-hero thumb-{gid}" id="hero">
      <div class="st-preview" id="preview" aria-hidden="true"></div>
      <button type="button" id="daily-btn" class="st-daily">
        <span class="st-daily-text"><b>오늘의 도전</b><small id="daily-info"></small></span>
        <span class="st-daily-go" id="daily-go">도전하기 →</span>
      </button>
    </div>

    <div class="st-ask" id="sound-ask" hidden>
      <span>{ICON_SOUND}효과음을 켤까요?</span>
      <button type="button" id="sound-yes" class="st-ask-yes">켜기</button>
      <button type="button" id="sound-no" class="st-ask-no">괜찮아요</button>
    </div>

    <div id="continue-wrap" hidden>
      <button type="button" id="continue-btn" class="st-continue">▶ 이어하기<small id="continue-info"></small></button>
      <p class="st-note">새 게임을 시작하면 하던 게임은 사라져요</p>
    </div>

    {pre_extra}<section class="st-pick" aria-labelledby="pick-label">
      <h2 class="st-label" id="pick-label">난이도</h2>
      <div class="st-choices" id="difficulty-list" role="radiogroup" aria-labelledby="pick-label"></div>
      <p class="st-detail" id="pick-detail"></p>
      {extra}<button type="button" id="start-btn" class="st-start">게임 시작</button>
      <p class="st-best"><span id="pick-best"></span>{stats_btn}</p>
    </section>

    <div id="daily-done-slot"></div>

    <div class="st-tools">
      <button type="button" class="st-tool large-text-toggle" aria-pressed="false">{ICON_TEXT}큰 글씨</button>
      <button type="button" class="st-tool dark-toggle" aria-pressed="false">{ICON_MOON}어두운 화면</button>
      <button type="button" class="st-tool sound-toggle" aria-pressed="false">{ICON_SOUND}소리</button>
      <a class="st-tool" href="../guide/{gid}.html">{ICON_HELP}도움말</a>
    </div>

    <!-- 광고 자리: 비어 있으면 화면에 보이지 않습니다. 게임 화면에는 두지 않습니다. -->
    <aside class="ad-slot" aria-label="광고"></aside>
  </main>'''

GAMES = [
  ('bubble-shooter', '버블 슈터', '판을 눌러 조준하고 발사하세요. 같은 무늬 3개를 이어 공을 모두 비워요.', True),
  ('match-three', '보석 3개 맞추기', '이웃한 보석을 두 번 눌러 바꿔요. 같은 모양 3개를 이으면 보석이 쏟아져요.', True),
  ('crossword', '가로세로 낱말퍼즐', '단서를 읽고 가로·세로 낱말을 채워요. 만나는 칸에는 같은 글자가 들어가요.', True),
  ('yut', '윷놀이', '컴퓨터와 즐기는 짧은 윷놀이. 던지고, 말을 고르고, 길을 선택하세요.', True),
  ('spot-differences', '틀린 그림 찾기', '두 그림에서 다른 곳을 찾아 눌러요. 시간 제한 없이 천천히 즐기세요.', True),
  ('2048', '2048', '같은 숫자를 밀어 합쳐 2048을 만들어 보세요.', False),
  ('memory', '카드 짝맞추기', '카드를 두 장씩 뒤집어 같은 그림을 찾는 기억력 게임이에요.', False),
  ('minesweeper', '지뢰찾기', '숫자는 주변 8칸의 지뢰 수예요. 지뢰 없는 칸을 모두 여세요.', False),
  ('blocks', '블록 쌓기', '떨어지는 블록으로 가로줄을 빈틈없이 채워 없애세요.', False),
  ('snake', '스네이크', '먹이를 먹으며 길게 자라요. 벽과 자기 몸을 피해 방향을 바꾸세요.', False),
  ('omok', '오목', '컴퓨터와 번갈아 돌을 놓아 다섯 개를 먼저 한 줄로 이으면 이겨요.', False),
  ('bricks', '벽돌깨기', '받침대로 공을 튕겨 벽돌을 모두 깨세요. 손가락 하나로 움직여요.', False),
  ('runner', '점프 러너', '화면을 눌러 장애물을 뛰어넘으며 최대한 멀리 달려요.', False),
  ('reversi', '리버시', '상대 돌을 내 돌로 끼워 뒤집으세요. 마지막에 내 돌이 더 많으면 이겨요.', False),
  ('sichuan', '사천성', '같은 그림을 두 번 이하로 꺾어 연결하세요. 모두 없애면 완성이에요.', False),
  ('number-baseball', '숫자야구', '스트라이크·볼 힌트를 보고 서로 다른 숫자를 맞혀 보세요.', False),
  ('freecell', '프리셀', '빈 프리셀과 빈 줄을 활용해 같은 무늬를 A부터 K까지 정리하세요.', False),
  ('klondike', '클론다이크 솔리테어', '덱에서 한 장씩 뽑아 같은 무늬를 A부터 K까지 정리하세요.', False),
  ('initial-quiz', '초성 퀴즈', '초성과 뜻을 보고 글자 버튼을 눌러 생활 낱말을 맞혀 보세요.', False),
  ('proverb-quiz', '속담 완성', '빈칸에 알맞은 말을 골라 익숙한 속담을 완성해 보세요.', False),
  ('nonogram', '노노그램', '가로·세로 숫자 힌트를 보고 칸을 칠해 숨은 그림을 완성해요.', False),
  ('word-search', '한글 단어 찾기', '글자판에 숨은 단어를 찾아 첫 글자와 끝 글자를 눌러 보세요.', False),
  ('go', '바둑', '9줄 바둑판에서 컴퓨터와 번갈아 돌을 놓아 내 영역을 넓혀 보세요.', False),
  ('janggi', '장기', '말을 누르고 이동할 점을 골라 컴퓨터와 한 수 두어 보세요.', False),
  ('sudoku', '스도쿠', '가로줄·세로줄·3×3 칸에 1~9를 한 번씩 채우는 숫자 퍼즐이에요.', True),
]

for gid, title, desc, stats in GAMES:
    p = os.path.join(ROOT, gid, 'index.html')
    s = open(p, encoding='utf-8').read()
    start = s.index('<!-- 시작 화면')
    end = s.index('</main>', start) + len('</main>')
    s = s[:start] + block(gid, title, desc, stats) + s[end:]
    # 공통 CSS·JS 연결 (한 번만)
    if 'href="../common/start.css"' not in s:
        s = s.replace('<link rel="stylesheet" href="style.css">', '<link rel="stylesheet" href="../common/thumbs.css">\n  <link rel="stylesheet" href="../common/start.css">\n  <link rel="stylesheet" href="style.css">', 1)
    if 'src="../common/start.js"' not in s:
        s = s.replace('<script src="../common/core.js"></script>', '<script src="../common/core.js"></script>\n  <script src="../common/thumbs.js"></script>\n  <script src="../common/start.js"></script>', 1)
    if 'src="../common/fx.js"' not in s:
        s = s.replace('<script src="../common/start.js"></script>', '<script src="../common/start.js"></script>\n  <script src="../common/fx.js"></script>', 1)
    open(p, 'w', encoding='utf-8').write(s)
    print('ok', gid)

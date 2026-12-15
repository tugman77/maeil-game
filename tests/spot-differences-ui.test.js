const test = require('node:test');
const assert = require('node:assert/strict');
const gameDom = require('./helpers/game-dom');
const G = require('../spot-differences/js/logic');
const GAME = 'maeil-game.spot-differences.game.v1', STATS = 'maeil-game.spot-differences.stats.v1';
const browser = options => gameDom('spot-differences', { scripts: ['spot-differences/js/art.js'], ...options });
const choose = (b, i, side = 'a') => b.element(`targets-${side}`).children.find(el => el.dataset.cell === String(i)).fire('click');

test('양쪽 그림 동일 정답·중복·오답, 힌트·되돌리기·새로고침 이어하기', () => {
  const b = browser(); b.click('start-btn'); const s = b.get(GAME); assert.equal(s.difficulty, 'normal');
  assert.equal(b.element('targets-a').children.length, 8);
  choose(b, s.changes[0], 'b'); choose(b, s.changes[0], 'a'); assert.deepEqual(b.get(GAME).found, [s.changes[0]]);
  const before = b.get(GAME); choose(b, [0,1,2,3,4,5,6,7].find(i => !s.changes.includes(i))); assert.deepEqual(b.get(GAME), before);
  b.click('hint-btn'); b.click('undo-btn'); assert.equal(b.get(GAME).hints, 1); assert.deepEqual(b.get(GAME).found, []);
  b.click('home-btn'); assert.equal(b.element('continue-wrap').hidden, false);
  const reloaded = browser({ saved: { [GAME]: b.get(GAME) } }); reloaded.click('continue-btn'); assert.deepEqual(reloaded.get(GAME), b.get(GAME));
});
test('확대 4구역이 8개 물체를 정확히 포함하고 확대 중 선택·힌트가 동작', () => {
  const b = browser(); b.click('start-btn'); const s = b.get(GAME); b.click('zoom-btn');
  const cells = [];
  for (let q = 0; q < 4; q++) {
    b.element('zoom-choices').children[q].fire('click');
    const visible = b.element('targets-a').children.map(el => +el.dataset.cell); cells.push(...visible);
    for (const side of ['a','b']) assert.match(b.element(`art-${side}`).innerHTML, new RegExp(`viewBox="${q % 2 * 160} ${Math.floor(q / 2) * 100} 160 100"`));
    if (q === 0) { const target = visible.find(i => s.changes.includes(i)); if (target !== undefined) choose(b, target); }
  }
  assert.deepEqual(cells.sort((a,b) => a-b), [0,1,2,3,4,5,6,7]);
  b.click('hint-btn'); const hinted = b.get(GAME).hinted[0];
  assert.ok(b.element('targets-a').children.some(el => el.dataset.cell === String(hinted) && el.className.includes('hinted')));
  b.click('zoom-btn'); assert.equal(b.element('targets-a').children.length, 8);
});
test('완료 출석·기록 한 번 반영과 같은 날짜 재도전·기록 화면', () => {
  const b = browser({ hash: '#daily' }), s = b.get(GAME);
  for (const i of s.changes) choose(b, i);
  assert.equal(b.element('result-screen').hidden, false); assert.equal(b.get(GAME), null); assert.equal(b.get(STATS).daily.played, 1);
  assert.ok(b.get('maeil-game.daily.v1').done['2026-11-23'].includes('spot-differences'));
  b.click('hint-btn'); b.window.fire('pagehide'); assert.equal(b.get(STATS).daily.played, 1);
  b.click('result-home-btn'); b.click('stats-btn'); assert.equal(b.element('stats-screen').hidden, false);
  assert.match(b.element('stats-list').children[3].textContent, /1판 완료 · 최고 힌트 0회/);
  b.click('stats-home-btn'); b.click('daily-btn'); assert.deepEqual(b.get(GAME), s);
});
test('일시정지와 탭 숨김·bfcache에서 진행 조작이 막히고 재개', () => {
  const b = browser(); b.click('start-btn'); const s = b.get(GAME); b.click('pause-btn');
  choose(b, s.changes[0]); b.click('hint-btn'); b.click('zoom-btn'); assert.deepEqual(b.get(GAME), s);
  assert.equal(b.element('play-area').inert, true); b.click('resume-btn'); choose(b, s.changes[0]); assert.equal(b.get(GAME).found.length, 1);
  b.document.hidden = true; b.document.fire('visibilitychange'); assert.equal(b.element('pause-overlay').hidden, false);
  b.click('resume-btn'); b.window.fire('pageshow', { persisted: true }); assert.equal(b.element('pause-overlay').hidden, false);
  b.key('Escape'); assert.equal(b.element('pause-overlay').hidden, true);
});
test('지난 날짜는 해당 날짜 출석, 손상 저장 무시·저장 차단 환경 조작', () => {
  const s = G.create('normal', { daily: '2026-11-22' }), b = browser({ saved: { [GAME]: s } });
  b.click('continue-btn'); for (const i of s.changes) choose(b, i);
  assert.ok(b.get('maeil-game.daily.v1').done['2026-11-22'].includes('spot-differences'));
  assert.equal(b.get('maeil-game.daily.v1').done['2026-11-23'], undefined);
  const bad = browser({ saved: { [GAME]: { version: 1 }, [STATS]: { normal: { hints: -1 } } } });
  assert.equal(bad.element('continue-wrap').hidden, true); bad.click('start-btn'); assert.ok(G.isValid(bad.get(GAME)));
  const blocked = browser({ blockedStorage: true }); blocked.click('start-btn'); blocked.click('hint-btn'); blocked.click('pause-btn'); blocked.click('resume-btn');
  assert.equal(blocked.element('game-screen').hidden, false);
});

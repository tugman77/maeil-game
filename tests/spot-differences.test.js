const test = require('node:test');
const assert = require('node:assert/strict');
const G = require('../spot-differences/js/logic');
const A = require('../spot-differences/js/art');
const M = require('../common/core');

test('3개 원본 풍경의 24개 물체는 실제로 모양이 달라지고 설명이 있다', () => {
  assert.equal(A.scenes.length, 3);
  for (let scene = 0; scene < 3; scene++) {
    assert.equal(A.scenes[scene].objects.length, 8);
    for (let i = 0; i < 8; i++) {
      assert.notEqual(A.cell(scene, i, false), A.cell(scene, i, true));
      assert.match(A.scenes[scene].descriptions[i], /달라요$/);
      assert.doesNotMatch(A.cell(scene, i, true), /(?:href=|<image|<text|<script)/);
    }
  }
});
test('세 난이도 1,095판에서 정답 수·그림 영역과 실제 SVG 변화가 일치', () => {
  const seen = new Set();
  for (const [difficulty, config] of Object.entries(G.DIFFICULTIES)) for (let day = 0; day < 365; day++) {
    const s = G.create(difficulty, { seed: `art:${day}` });
    assert.ok(G.isValid(s)); assert.equal(s.changes.length, config.count); seen.add(s.scene);
    // Render both complete images, independently split by translated object group.
    const left = [...A.render(s.scene).matchAll(/<g transform="translate\((\d+) (\d+)\)">(.*?)<\/g><\/g>/g)];
    const right = [...A.render(s.scene, s.changes).matchAll(/<g transform="translate\((\d+) (\d+)\)">(.*?)<\/g><\/g>/g)];
    assert.equal(left.length, 8); assert.equal(right.length, 8);
    const changed = left.flatMap((cell, i) => cell[3] !== right[i][3] ? [i] : []);
    assert.deepEqual(changed, s.changes);
    for (let i = 0; i < 8; i++) { assert.equal(+left[i][1], i % 4 * 80); assert.equal(+left[i][2], Math.floor(i / 4) * 100); }
  }
  assert.equal(seen.size, 3);
});
test('오늘의 도전은 공통 dailyRandom을 사용하고 난이도와 무관하게 같은 판', () => {
  for (let n = 0; n < 365; n++) {
    const daily = new Date(Date.UTC(2026, 0, n + 1)).toISOString().slice(0, 10);
    const a = G.create('easy', { daily }), b = G.create('hard', { daily });
    assert.deepEqual(a, b); assert.equal(a.difficulty, 'normal'); assert.equal(a.changes.length, 5);
    assert.equal(a.scene, Math.floor(M.dailyRandom('spot-differences', daily)() * 3));
  }
  assert.notDeepEqual(G.create('normal', { daily: '2026-12-15' }), G.create('normal', { daily: '2026-12-16' }));
});
test('오답·잘못된 좌표·중복 선택은 진행과 기록을 바꾸지 않는다', () => {
  const s = G.create('easy', { seed: 'select' }), original = structuredClone(s);
  for (const i of [-1, 8, NaN, Infinity, '1', null, 1.5]) assert.equal(G.select(s, i), 'invalid');
  assert.equal(G.select(s, Array.from({ length: 8 }, (_, i) => i).find(i => !s.changes.includes(i))), 'miss');
  assert.deepEqual(s, original);
  assert.equal(G.select(s, s.changes[0]), 'found');
  assert.equal(G.select(s, s.changes[0]), 'repeated'); assert.deepEqual(s.found, [s.changes[0]]);
});
test('힌트는 자동 정답 처리하지 않고 영역별 한 번, 되돌려도 사용량 보존', () => {
  const s = G.create('hard', { seed: 'hints' });
  const first = G.hint(s); assert.equal(first, s.changes[0]); assert.equal(s.found.length, 0);
  G.select(s, first); assert.ok(G.undo(s)); assert.equal(s.hints, 1); assert.deepEqual(s.hinted, [first]);
  const all = [first]; let i;
  while ((i = G.hint(s)) >= 0) all.push(i);
  assert.deepEqual(all, s.changes); assert.equal(s.hints, 7); assert.equal(s.found.length, 0);
  assert.equal(G.hint(s), -1); assert.ok(G.isValid(s));
});
test('빈 이력 되돌리기 거부, 선택 역순으로 되돌리기, 완료 후 변경 금지', () => {
  const s = G.create('normal', { seed: 'undo' }); assert.equal(G.undo(s), false);
  G.select(s, s.changes[1]); G.select(s, s.changes[0]); assert.ok(G.undo(s)); assert.deepEqual(s.found, [s.changes[1]]);
  for (const i of s.changes) G.select(s, i);
  assert.ok(G.isDone(s)); const done = structuredClone(s);
  assert.equal(G.hint(s), -1); assert.equal(G.undo(s), false); assert.equal(G.select(s, 0), 'finished'); assert.deepEqual(s, done);
});
test('저장 왕복 복원과 판·힌트·날짜·난이도 손상 거부', () => {
  const s = G.create('normal', { daily: '2026-12-15' }); G.hint(s); G.select(s, s.changes[0]);
  assert.ok(G.isValid(JSON.parse(JSON.stringify(s))));
  const bad = [x => x.version = 2, x => x.scene = 99, x => x.changes.reverse(), x => x.seed = 'forged', x => x.daily = '2026-02-30', x => x.daily = undefined, x => x.difficulty = 'hard', x => x.found.push(x.found[0]), x => x.found.push(-1), x => x.hinted = [8], x => x.hints = -1, x => x.hints = 7, x => x.hinted.push(x.hinted[0]), x => x.found = {}, x => x.changes = null];
  for (const change of bad) { const copy = structuredClone(s); change(copy); assert.equal(G.isValid(copy), false, String(change)); }
  for (const value of [null, {}, [], { version: 1, difficulty: { toString: null } }, { version: 1, difficulty: '__proto__' }, { version: 1, difficulty: 'constructor' }]) assert.equal(G.isValid(value), false);
  assert.throws(() => G.create('constructor')); assert.throws(() => G.create('normal', { daily: 'bad' }));
});
test('최고 기록은 힌트 최소·완료 판 수 누적, 손상 기록 복구', () => {
  const s = G.create('normal', { seed: 'record' }); s.hints = 3;
  assert.deepEqual(G.record(null, s), { played: 1, hints: 3 });
  assert.deepEqual(G.record({ played: 2, hints: 1 }, s), { played: 3, hints: 1 });
  assert.deepEqual(G.record({ played: 2, hints: 4 }, s), { played: 3, hints: 3 });
  assert.deepEqual(G.record({ played: -1, hints: -1 }, s), { played: 1, hints: 3 });
  assert.match(G.shareText(s), /힌트 3회/); assert.doesNotMatch(G.shareText(s), /해의|나무|창문/);
});
